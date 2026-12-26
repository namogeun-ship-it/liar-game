import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  }, { waitUntil() {}, passThroughOnException() {} });
}

test("한국어 라이어 게임 홈을 렌더링한다", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html[^>]*lang="ko"/i);
  assert.match(html, /라이어 게임/);
  assert.match(html, /인원수/);
  assert.match(html, /참가자 이름/);
  assert.match(html, /주제 선택/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/);
});

test("모든 주제와 핵심 게임 단계가 구현되어 있다", async () => {
  const [page, words] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/words.ts", import.meta.url), "utf8"),
  ]);
  for (const topic of ["나라", "동물", "음식", "스포츠", "감정", "캐릭터", "직업", "사물", "장소", "위인"]) assert.match(words, new RegExp(`${topic}:`));
  for (const step of ["내 역할 확인", "설명 완료", "라이어 투표", "마지막 기회", "정답 확인", "같은 설정으로 다시 하기"]) assert.match(page, new RegExp(step));
  assert.match(page, /s\.round < s\.totalRounds/);
  assert.match(page, /Math\.floor\(Math\.random\(\) \* s\.count\)/);
  assert.match(page, /sessionStorage/);
});

test("설명 바퀴 수와 기기별 제시어 편집을 제공한다", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /\[1, 2, 3, 4, 5\]/);
  assert.match(page, /설명 바퀴 수/);
  assert.match(page, /제시어 관리/);
  assert.match(page, /새 제시어 입력/);
  assert.match(page, /기본값 복원/);
  assert.match(page, /localStorage/);
  assert.match(page, /pickWord\(wordBanks\[s\.topic\]/);
  assert.match(page, /설정 화면으로 돌아가기/);
  assert.match(page, /phase: "setup"/);
});
