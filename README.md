# 옆에서 보면

AI가 "폭 16cm, 한 뼘"이라고 추천한 정수기를 옆으로 돌려 깊이를 보고, 우리 집 조리대에 남는 자리를 재는 웹입니다.

**쓰는 때**: 원룸에 놓을 정수기를 고르고 렌탈 신청을 누르기 직전.

출처: GenRank.com

## 실행 (Node.js 20.12 이상, 설치할 패키지 없음)

```
# .env.local 에 GENRANK_API_KEY=... 한 줄을 적고
node go.mjs          # 답 받기 → 페이지 만들기 → http://localhost:4173
node go.mjs build    # 받아 둔 답으로 페이지만 다시 만들기
node --test          # 크기 읽는 규칙 시험
```

## 쓴 GenRank.com API (v2, 모두 GET, language=ko)

| 경로 | 쓰는 곳 |
| --- | --- |
| `/runs` | 끝난 측정 주 확인. 새 주가 있을 때만 새로 받음 |
| `/categories/products-home-water-purifiers/questions` | 정수기 질문 목록 |
| `/categories/products-home-water-purifiers/rankings` | 측정 주 순위 저장 |
| `/questions/{slug}/results?week=` | AI 답 원문. 폭만 말했는지 깊이도 말했는지 셈 |

키는 서버(내 컴퓨터, GitHub Actions 비밀값)에서만 읽습니다. 방문자의 브라우저는 API를 부르지 않습니다.

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `src/fetch.mjs` | 답 받기. 받은 주는 `data/raw/`에 두고 다시 부르지 않음. 429와 503은 기다렸다 재시도 |
| `src/analyze.mjs` | 답을 제품별로 끊어 폭·깊이 숫자를 읽음 |
| `src/build.mjs` | 첫 화면, 제품(`/p/`), 질문(`/q/`), 전체(`/c/`), AI별 비교(`/ai/`) 페이지를 정적 HTML로 만듦 |
| `src/scene.js` | 정수기·조리대·컵을 WebGL로 그림. 라이브러리 없음 |
| `src/fit.js` | 조리대에 맞는 정수기 고르기. 앞에 10cm 남으면 맞는 것 |
| `src/app.js` | 돌리기, 치수선, 컵과 소리, 조리대 계산, 실물 크기 인쇄, 답 원문 |
| `data/products.json` | 제품 크기, 확인한 주소, 그림에 쓰는 겉모양과 색 |
| `tools/pictures.mjs` | 제품 작은 그림과 공유 그림을 크롬으로 다시 뽑음 (미리보기를 켠 채 실행) |
| `.github/workflows/site.yml` | 날마다 새 측정 주를 확인하고 배포 |

안 될 때 화면: 답 원문을 부를 때 `?state=slow`, `?state=error`, `?state=empty`로 확인할 수 있습니다.

## 한계

- 답 전체를 셀 때 애매한 표기(세로, 두 숫자 곱)는 깊이를 말한 쪽에 넣습니다. 제품별로 셀 때 “세로”는 깊이로 세지 않습니다.
- 크기를 확인한 제품만 셉니다. 크기는 제조사·판매처 표기입니다.
- 벽 틈 5cm와 조리대 깊이 60cm는 가정값이며 화면에서 바꿉니다.
- 답변 수는 품질이나 판매 순위가 아닙니다.

## 만든 과정

기획 선택과 제출은 사람이, 코드·화면·문구 작성과 자료 조사는 Claude가 도왔습니다. 글꼴: Gothic A1(SIL OFL, Google Fonts). 외부 라이브러리와 남의 그림은 쓰지 않았습니다.
