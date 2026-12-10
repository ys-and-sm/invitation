# 정연석 · 김수민 모바일 청첩장

2027년 5월 8일 토요일 오후 12시 · 파주 헤이리 웨딩마을

정적 웹페이지(HTML 한 파일 + 이미지·폰트)라서 GitHub Pages에 그대로 올리면 돼요.
Claude Code에서 이어서 작업할 때 필요한 내용은 [`CLAUDE.md`](CLAUDE.md)에 모두 정리돼 있어요.

## 1. 내 컴퓨터에서 보기

```bash
cd wedding-invitation
python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 여세요. 휴대폰 화면처럼 보려면 개발자 도구의 기기 모드(iPhone 등)를 켜면 돼요.

## 2. GitHub Pages로 배포하기

### Claude Code에게 맡길 때

Claude Code를 이 폴더에서 열고 이렇게 말하면 돼요.

> 이 폴더를 `wedding` 이라는 GitHub 저장소로 올리고 GitHub Pages로 배포해줘.

### 직접 할 때

```bash
cd wedding-invitation
git init
git add .
git commit -m "모바일 청첩장 첫 배포"
git branch -M main

# GitHub CLI(gh)가 있으면
gh repo create wedding --public --source=. --push

# 없으면 github.com에서 빈 저장소 'wedding'을 만든 뒤
git remote add origin https://github.com/USERNAME/wedding.git
git push -u origin main
```

그다음 GitHub 저장소에서 아래처럼 설정하세요.

1. **Settings → Pages**를 열어요
2. **Build and deployment → Source**를 *Deploy from a branch*로 골라요
3. **Branch**를 `main`, 폴더를 `/ (root)`로 고르고 **Save**를 눌러요
4. 1~2분 뒤 `https://USERNAME.github.io/wedding/` 주소로 열려요

> 무료 계정은 **공개(public) 저장소**에서만 GitHub Pages를 쓸 수 있어요. 그래서 저장소 파일(페이지에 보이는 계좌번호 포함)을 누구나 볼 수 있어요. 검색엔진에는 노출되지 않게 `noindex`를 넣어뒀어요. 참석 응답과 방명록은 저장소가 아니라 두 분의 구글 시트에 저장되니 걱정하지 않아도 돼요.

### 배포 후 꼭 할 일

`index.html` 위쪽의 주석 두 줄에서 USERNAME/REPO를 실제 주소로 바꾸고 주석을 풀어주세요.
그래야 카카오톡으로 링크를 보냈을 때 대표 이미지(`img/og.jpg`)가 미리보기에 떠요.

```html
<meta property="og:url" content="https://USERNAME.github.io/wedding/">
<meta property="og:image" content="https://USERNAME.github.io/wedding/img/og.jpg">
```

카카오톡은 미리보기를 한동안 저장해 둬요. 수정 후에도 예전 미리보기가 보이면 [카카오 공유 디버거](https://developers.kakao.com/tool/debugger/sharing)에서 캐시를 지우세요.

### 나만의 주소를 쓰고 싶다면 (선택)

도메인을 샀다면 Settings → Pages → Custom domain에 입력하고, 도메인 업체에서 CNAME을 `USERNAME.github.io`로 연결하면 돼요.

## 3. 참석 의사 · 방명록을 구글 시트로 모으기

[`docs/구글시트_설정_안내.md`](docs/구글시트_설정_안내.md)를 따라 응답 시트에 Apps Script를 붙여 넣고 웹 앱으로 배포한 뒤,
나온 주소를 `index.html`의 `SHEET_URL`에 넣으면 돼요. 주소를 넣기 전까지는 '미리보기'로 동작해서 저장되지 않아요.

## 4. 하객에게 보내기 전에

- `index.html` 첫 줄 `<html lang="ko" data-preview="on">`에서 `data-preview="on"`을 지우면 시안 막대와 점선 '확정 필요' 표시가 사라져요
- `SHEET_URL`을 넣고 테스트 응답이 시트에 쌓이는지 확인하세요
- `CLAUDE.md` 맨 아래 검수 목록을 확인하세요

## 폴더 구조

| 경로 | 내용 |
|---|---|
| `index.html` | 청첩장 페이지 전체 |
| `img/` | 메인 일러스트, 카네이션, 실링, 종이 질감, 원본 약도, 공유 이미지 |
| `fonts/` | 마루부리 서브셋 (페이지에 쓰는 글자만 담아 가볍게 만든 폰트) |
| `apps-script/` | 구글 시트에 붙여 넣을 응답 수집 코드 |
| `docs/` | 처음 작성한 요청서, 준비 자료 체크리스트, 구글 시트 설정 안내 |
| `tools/` | 실링·종이 이미지 생성, 폰트 서브셋, 화면 자동 점검, Apps Script 테스트 |
