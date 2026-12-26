"use client";

import { useEffect, useMemo, useState } from "react";
import { WORDS, TOPIC_ICONS, type Topic } from "./words";

type Phase = "setup" | "confirm" | "roles" | "describe" | "vote" | "guess" | "result";
type Result = "wrong-vote" | "liar-win" | "citizen-win" | null;

type GameState = {
  phase: Phase;
  count: number;
  names: string[];
  order: number[];
  topic: Topic;
  totalRounds: number;
  word: string;
  liar: number;
  roleIndex: number;
  roleVisible: boolean;
  round: number;
  turn: number;
  vote: number | null;
  guess: string;
  result: Result;
};

const STORAGE_KEY = "liar-game-state-v1";
const WORD_BANK_KEY = "liar-game-word-bank-v1";
const topics = Object.keys(WORDS) as Topic[];
type WordBank = Record<Topic, string[]>;

const defaultWordBank = (): WordBank => Object.fromEntries(
  topics.map((topic) => [topic, [...WORDS[topic]]]),
) as WordBank;

const initialState = (): GameState => ({
  phase: "setup",
  count: 4,
  names: Array.from({ length: 10 }, (_, i) => `${i + 1}번님`),
  order: [0, 1, 2, 3],
  topic: "음식",
  totalRounds: 3,
  word: "",
  liar: -1,
  roleIndex: 0,
  roleVisible: false,
  round: 1,
  turn: 0,
  vote: null,
  guess: "",
  result: null,
});

function shuffled<T>(source: T[]) {
  const next = [...source];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function pickWord(pool: string[], previous = "") {
  const candidates = pool.length > 1 ? pool.filter((item) => item !== previous) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function Progress({ state }: { state: GameState }) {
  const map: Record<Phase, number> = { setup: 0, confirm: 1, roles: 2, describe: 3, vote: 4, guess: 5, result: 6 };
  if (state.phase === "setup") return null;
  return (
    <div className="progress-wrap" aria-label="게임 진행 상황">
      <div className="progress-label"><span>게임 진행</span><b>{map[state.phase]} / 6</b></div>
      <div className="progress-track"><span style={{ width: `${(map[state.phase] / 6) * 100}%` }} /></div>
    </div>
  );
}

export default function Home() {
  const [state, setState] = useState<GameState>(initialState);
  const [ready, setReady] = useState(false);
  const [wordBanks, setWordBanks] = useState<WordBank>(defaultWordBank);
  const [wordBankReady, setWordBankReady] = useState(false);
  const [wordEditorOpen, setWordEditorOpen] = useState(false);
  const [newWord, setNewWord] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingWord, setEditingWord] = useState("");
  const [wordMessage, setWordMessage] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) setState({ ...initialState(), ...JSON.parse(saved), roleVisible: false });
      } catch { /* 손상된 저장값은 무시한다. */ }
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, roleVisible: false }));
  }, [state, ready]);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem(WORD_BANK_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<WordBank>;
          const next = defaultWordBank();
          topics.forEach((topic) => {
            if (Array.isArray(parsed[topic]) && parsed[topic]!.length > 0) {
              const cleaned = parsed[topic]!.filter((word) => typeof word === "string" && word.trim()).map((word) => word.trim());
              if (cleaned.length > 0) next[topic] = cleaned;
            }
          });
          setWordBanks(next);
        }
      } catch { /* 손상된 제시어 저장값은 기본 목록으로 복구한다. */ }
      setWordBankReady(true);
    });
  }, []);

  useEffect(() => {
    if (wordBankReady) localStorage.setItem(WORD_BANK_KEY, JSON.stringify(wordBanks));
  }, [wordBanks, wordBankReady]);

  const activeIds = useMemo(() => Array.from({ length: state.count }, (_, i) => i), [state.count]);
  const currentRoleId = state.order[state.roleIndex];
  const currentSpeakerId = state.order[state.turn];
  const safeName = (id: number) => state.names[id]?.trim() || `${id + 1}번님`;

  const updateCount = (count: number) => setState((s) => ({
    ...s,
    count,
    order: Array.from({ length: count }, (_, i) => s.order.includes(i) ? i : i),
  }));

  const moveOrder = (index: number, direction: -1 | 1) => setState((s) => {
    const target = index + direction;
    if (target < 0 || target >= s.order.length) return s;
    const order = [...s.order];
    [order[index], order[target]] = [order[target], order[index]];
    return { ...s, order };
  });

  const changeTopic = (topic: Topic) => {
    setState((s) => ({ ...s, topic }));
    setEditingIndex(null);
    setEditingWord("");
    setNewWord("");
    setWordMessage("");
  };

  const addWord = () => {
    const word = newWord.trim();
    if (!word) return;
    if (wordBanks[state.topic].some((item) => item.toLocaleLowerCase("ko-KR") === word.toLocaleLowerCase("ko-KR"))) {
      setWordMessage("이미 있는 제시어예요.");
      return;
    }
    setWordBanks((banks) => ({ ...banks, [state.topic]: [...banks[state.topic], word] }));
    setNewWord("");
    setWordMessage(`추가 완료: ‘${word}’`);
  };

  const saveEditedWord = () => {
    const word = editingWord.trim();
    if (editingIndex === null || !word) return;
    if (wordBanks[state.topic].some((item, index) => index !== editingIndex && item.toLocaleLowerCase("ko-KR") === word.toLocaleLowerCase("ko-KR"))) {
      setWordMessage("이미 있는 제시어예요.");
      return;
    }
    setWordBanks((banks) => {
      const list = [...banks[state.topic]];
      list[editingIndex] = word;
      return { ...banks, [state.topic]: list };
    });
    setEditingIndex(null);
    setEditingWord("");
    setWordMessage(`변경 완료: ‘${word}’`);
  };

  const deleteEditedWord = () => {
    if (editingIndex === null) return;
    if (wordBanks[state.topic].length === 1) {
      setWordMessage("제시어는 한 개 이상 있어야 해요.");
      return;
    }
    const deleted = wordBanks[state.topic][editingIndex];
    setWordBanks((banks) => ({ ...banks, [state.topic]: banks[state.topic].filter((_, index) => index !== editingIndex) }));
    setEditingIndex(null);
    setEditingWord("");
    setWordMessage(`삭제 완료: ‘${deleted}’`);
  };

  const resetTopicWords = () => {
    setWordBanks((banks) => ({ ...banks, [state.topic]: [...WORDS[state.topic]] }));
    setEditingIndex(null);
    setEditingWord("");
    setWordMessage(`${state.topic} 제시어를 기본 목록으로 복원했어요.`);
  };

  const startRoles = (freshWord = true) => setState((s) => ({
    ...s,
    phase: "roles",
    word: freshWord ? pickWord(wordBanks[s.topic], s.word) : s.word,
    liar: Math.floor(Math.random() * s.count),
    roleIndex: 0,
    roleVisible: false,
    round: 1,
    turn: 0,
    vote: null,
    guess: "",
    result: null,
  }));

  const finishRole = () => setState((s) => {
    if (s.roleIndex === s.count - 1) return { ...s, phase: "describe", roleVisible: false, round: 1, turn: 0 };
    return { ...s, roleIndex: s.roleIndex + 1, roleVisible: false };
  });

  const finishDescription = () => setState((s) => {
    if (s.turn < s.count - 1) return { ...s, turn: s.turn + 1 };
    if (s.round < s.totalRounds) return { ...s, round: s.round + 1, turn: 0 };
    return { ...s, phase: "vote", turn: 0 };
  });

  const submitVote = () => setState((s) => s.vote === s.liar
    ? { ...s, phase: "guess" }
    : { ...s, phase: "result", result: "wrong-vote" });

  const submitGuess = () => setState((s) => {
    const clean = (value: string) => value.trim().replace(/\s+/g, "").toLocaleLowerCase("ko-KR");
    const correct = clean(s.guess) === clean(s.word);
    return { ...s, phase: "result", result: correct ? "liar-win" : "citizen-win" };
  });

  const home = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setState((s) => ({
      ...s,
      phase: "setup",
      word: "",
      liar: -1,
      roleIndex: 0,
      roleVisible: false,
      round: 1,
      turn: 0,
      vote: null,
      guess: "",
      result: null,
    }));
  };

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <section className="game-container">
        <div className="topbar">
          <header className="brand" onClick={state.phase === "setup" ? undefined : home} onKeyDown={(e) => { if (state.phase !== "setup" && (e.key === "Enter" || e.key === " ")) home(); }} role={state.phase === "setup" ? undefined : "button"} tabIndex={state.phase === "setup" ? -1 : 0}>
            <span className="brand-mark">🎭</span>
            <div><h1>라이어 게임</h1><p>말 속에 숨은 한 명을 찾아라</p></div>
          </header>
          {state.phase !== "setup" && <button className="home-button" onClick={home} aria-label="설정 화면으로 돌아가기">🏠 홈</button>}
        </div>
        <Progress state={state} />

        {state.phase === "setup" && (
          <div className="screen-stack">
            <div className="hero-copy"><span className="eyebrow">일반 모드</span><h2>누가 진실을<br />흉내 내고 있을까요?</h2><p>한 대의 휴대폰을 돌려 보며 바로 시작하세요.</p></div>

            <article className="card setup-card">
              <div className="section-heading"><div><span>01</span><h3>인원수</h3></div><b>2명부터 10명</b></div>
              <div className="counter">
                <button aria-label="인원 줄이기" onClick={() => updateCount(Math.max(2, state.count - 1))} disabled={state.count === 2}>−</button>
                <div><strong>{state.count}</strong><span>명</span></div>
                <button aria-label="인원 늘리기" onClick={() => updateCount(Math.min(10, state.count + 1))} disabled={state.count === 10}>＋</button>
              </div>
            </article>

            <article className="card setup-card">
              <div className="section-heading"><div><span>02</span><h3>설명 바퀴 수</h3></div><b>1바퀴부터 5바퀴</b></div>
              <div className="round-picker">
                <p>모두 몇 번씩 설명할까요?</p>
                <div className="round-options" role="group" aria-label="설명 바퀴 수">
                  {[1, 2, 3, 4, 5].map((rounds) => <button key={rounds} className={state.totalRounds === rounds ? "selected" : ""} aria-pressed={state.totalRounds === rounds} onClick={() => setState((s) => ({ ...s, totalRounds: rounds }))}>{rounds}</button>)}
                </div>
              </div>
            </article>

            <article className="card setup-card">
              <div className="section-heading"><div><span>03</span><h3>참가자 이름</h3></div><b>직접 입력</b></div>
              <div className="name-grid">
                {activeIds.map((id) => <label key={id}><span>{id + 1}</span><input aria-label={`${id + 1}번 참가자 이름`} maxLength={12} value={state.names[id]} onChange={(e) => setState((s) => { const names = [...s.names]; names[id] = e.target.value; return { ...s, names }; })} /></label>)}
              </div>
            </article>

            <article className="card setup-card">
              <div className="section-heading"><div><span>04</span><h3>말할 순서</h3></div><button className="mini-button" onClick={() => setState((s) => ({ ...s, order: shuffled(activeIds) }))}>🔀 랜덤 순서</button></div>
              <div className="order-list">
                {state.order.map((id, index) => (
                  <div className="order-row" key={id}><i>{index + 1}</i><strong>{safeName(id)}</strong><div><button aria-label={`${safeName(id)} 순서 올리기`} onClick={() => moveOrder(index, -1)} disabled={index === 0}>↑</button><button aria-label={`${safeName(id)} 순서 내리기`} onClick={() => moveOrder(index, 1)} disabled={index === state.order.length - 1}>↓</button></div></div>
                ))}
              </div>
            </article>

            <article className="card setup-card">
              <div className="section-heading"><div><span>05</span><h3>주제 선택</h3></div><button className="mini-button" onClick={() => { setWordEditorOpen((open) => !open); setWordMessage(""); }}>⚙️ 제시어 관리</button></div>
              <div className="topic-grid">
                {topics.map((topic) => <button key={topic} className={state.topic === topic ? "selected" : ""} onClick={() => changeTopic(topic)}><span>{TOPIC_ICONS[topic]}</span>{topic}<i>{state.topic === topic ? "✓" : ""}</i></button>)}
              </div>
              {wordEditorOpen && <div className="word-manager">
                <div className="word-manager-head"><div><strong>{TOPIC_ICONS[state.topic]} {state.topic} 제시어</strong><span>{wordBanks[state.topic].length}개 · 제시어를 눌러 수정</span></div><button onClick={resetTopicWords}>기본값 복원</button></div>
                <div className="add-word"><input aria-label="새 제시어" maxLength={30} placeholder="새 제시어 입력" value={newWord} onChange={(e) => setNewWord(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addWord(); }} /><button onClick={addWord} disabled={!newWord.trim()}>＋ 추가</button></div>
                {editingIndex !== null && <div className="edit-word"><label><span>제시어 수정</span><input aria-label="선택한 제시어 수정" maxLength={30} value={editingWord} onChange={(e) => setEditingWord(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") saveEditedWord(); }} /></label><button className="save" onClick={saveEditedWord} disabled={!editingWord.trim()}>저장</button><button className="delete" onClick={deleteEditedWord}>삭제</button></div>}
                {wordMessage && <p className="word-message" role="status">{wordMessage}</p>}
                <div className="word-cloud">{wordBanks[state.topic].map((word, index) => <button key={`${word}-${index}`} className={editingIndex === index ? "editing" : ""} onClick={() => { setEditingIndex(index); setEditingWord(word); setWordMessage(""); }}>{word}<span>✎</span></button>)}</div>
                <p className="storage-note">이 기기의 브라우저에만 저장됩니다.</p>
              </div>}
            </article>
            <button className="primary start-button" onClick={() => setState((s) => ({ ...s, phase: "confirm" }))}>설정 확인하기 <span>→</span></button>
          </div>
        )}

        {state.phase === "confirm" && (
          <article className="card focus-card">
            <div className="big-icon">✨</div><span className="eyebrow">시작 전 마지막 확인</span><h2>이대로 시작할까요?</h2>
            <div className="summary-grid">
              <div><span>참가 인원</span><strong>{state.count}명</strong></div><div><span>설명 횟수</span><strong>{state.totalRounds}바퀴</strong></div><div><span>선택 주제</span><strong>{TOPIC_ICONS[state.topic]} {state.topic}</strong></div>
            </div>
            <div className="summary-block"><span>말할 순서</span><ol>{state.order.map((id) => <li key={id}>{safeName(id)}</li>)}</ol></div>
            <div className="notice">🎲 제시어와 라이어는 시작할 때 무작위로 정해집니다.</div>
            <button className="primary" onClick={() => startRoles(true)}>게임 시작</button><button className="secondary" onClick={() => setState((s) => ({ ...s, phase: "setup" }))}>설정 수정</button>
          </article>
        )}

        {state.phase === "roles" && (
          <article className={`card focus-card secret-card ${state.roleVisible ? "revealed" : ""}`}>
            {!state.roleVisible ? <>
              <div className="lock-orb">🔒</div><span className="eyebrow">역할 확인 · {state.roleIndex + 1}/{state.count}</span><h2>{safeName(currentRoleId)} 차례</h2><p>다른 사람이 보지 않도록<br />휴대폰을 가까이 들고 확인하세요.</p>
              <button className="primary" onClick={() => setState((s) => ({ ...s, roleVisible: true }))}>내 역할 확인</button>
            </> : <>
              {currentRoleId === state.liar ? <><div className="big-icon">🕵️</div><span className="eyebrow danger">비밀 역할</span><h2>당신은 라이어입니다!</h2><p>제시어는 공개되지 않습니다.<br />설명을 듣고 정답을 추리하세요.</p><div className="liar-secret">쉿, 표정 관리하세요!</div></> : <><div className="big-icon">🔑</div><span className="eyebrow citizen">비밀 역할</span><h2>시민입니다</h2><p className="word-label">제시어</p><div className="secret-word">{state.word}</div><p>제시어를 직접 말하지 말고 설명하세요.</p></>}
              <button className="primary" onClick={finishRole}>확인했어요 <span>→</span></button>
            </>}
          </article>
        )}

        {state.phase === "describe" && (
          <article className="card focus-card describe-card">
            <div className="round-tabs">{Array.from({ length: state.totalRounds }, (_, index) => index + 1).map((r) => <span key={r} className={r === state.round ? "active" : r < state.round ? "done" : ""}>{r < state.round ? "✓" : r}바퀴</span>)}</div>
            <div className="mic-orb">🎤</div><span className="eyebrow">{state.round}바퀴 · {state.turn + 1}/{state.count}</span><h2>{safeName(currentSpeakerId)} 차례</h2><p>제시어를 직접 말하지 않고<br />한 가지 특징을 설명해주세요.</p>
            <div className="tip">💡 앞사람과 다른 설명이면 라이어를 찾기 쉬워요.</div>
            <button className="primary" onClick={finishDescription}>설명 완료 <span>→</span></button>
          </article>
        )}

        {state.phase === "vote" && (
          <article className="card focus-card vote-card">
            <div className="big-icon">🗳️</div><span className="eyebrow">최종 선택</span><h2>라이어 투표</h2><p>가장 수상했던 한 명을 선택하세요.<br />선택 후에는 바꿀 수 없어요.</p>
            <div className="vote-grid">{activeIds.map((id) => <button key={id} className={state.vote === id ? "selected" : ""} onClick={() => setState((s) => ({ ...s, vote: id }))}><span>{state.vote === id ? "✓" : "?"}</span><strong>{safeName(id)}</strong></button>)}</div>
            <button className="primary" disabled={state.vote === null} onClick={submitVote}>투표하기</button>
          </article>
        )}

        {state.phase === "guess" && (
          <article className="card focus-card guess-card">
            <div className="big-icon">🕵️</div><span className="eyebrow danger">라이어의 마지막 기회</span><h2>{safeName(state.liar)},<br />제시어를 맞혀보세요!</h2><p>정확한 제시어를 입력하면<br />라이어가 역전 승리합니다.</p>
            <label className="guess-input"><span>제시어 입력</span><input autoComplete="off" maxLength={30} placeholder="정답을 입력하세요" value={state.guess} onChange={(e) => setState((s) => ({ ...s, guess: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter" && state.guess.trim()) submitGuess(); }} /></label>
            <button className="primary" disabled={!state.guess.trim()} onClick={submitGuess}>정답 확인</button>
          </article>
        )}

        {state.phase === "result" && (
          <article className={`card focus-card result-card ${state.result}`}>
            <div className="confetti">✦ <span>✦</span> ✦</div>
            <div className="big-icon">{state.result === "citizen-win" ? "🎉" : state.result === "wrong-vote" ? "😱" : "🕵️"}</div>
            <span className="eyebrow">게임 종료</span>
            <h2>{state.result === "citizen-win" ? "시민 승리!" : state.result === "liar-win" ? "라이어 승리!" : "잘못 투표했습니다!"}</h2>
            <p>{state.result === "citizen-win" ? "라이어의 추리가 빗나갔습니다." : state.result === "liar-win" ? "라이어가 제시어를 알아냈습니다!" : `선택한 ${safeName(state.vote!)}은 라이어가 아니었습니다.`}</p>
            <div className="reveal-box"><div><span>실제 라이어</span><strong>🕵️ {safeName(state.liar)}</strong></div><div><span>제시어</span><strong>{state.word}</strong></div></div>
            <button className="primary" onClick={() => setState((s) => ({ ...s, phase: "confirm", word: "", liar: -1, vote: null, guess: "", result: null }))}>🔄 같은 설정으로 다시 하기</button>
            <button className="secondary" onClick={home}>🏠 홈으로 돌아가기</button>
          </article>
        )}

        <footer>한 대의 휴대폰으로 즐기는 비밀 추리 게임</footer>
      </section>
    </main>
  );
}
