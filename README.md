# 협찬노트

블로그 협찬 일정과 글 초안을 관리하는 웹 서비스입니다. Next.js, Supabase, OpenAI API를 씁니다.

## 처음 설정하기

Node 22 이상이 필요합니다. `nvm use`를 실행하면 맞춰집니다.

1. `npm install`
2. [Supabase](https://supabase.com/dashboard)에서 프로젝트를 만듭니다.
3. SQL Editor에 `supabase/migrations` 폴더의 SQL을 파일 이름 순서대로 붙여 넣고 실행합니다.
4. Supabase의 Authentication 설정에서 다음을 맞춥니다.
   - Site URL: `http://localhost:3000` (배포 후에는 배포 주소)
   - Redirect URLs: `http://localhost:3000/auth/callback**`, `https://배포주소/auth/callback**`
   - 이메일 확인(Confirm email) 켜기, 비밀번호 최소 10자
5. `.env.example`을 `.env.local`로 복사하고 값을 채웁니다.
6. `npm run dev`

로컬에서만 로그인을 건너뛰려면 `.env.local`에 `AUTH_DISABLED=true`와 임시 계정 값을 넣습니다. `SITE_URL`이 localhost가 아니면 이 설정은 무시됩니다.

아이폰 알림은 홈 화면에 추가한 앱에서만 켜집니다. 방문 당일, 마감 전날, 마감 당일 아침 8시(한국)에 보냅니다. 배포하면 Vercel Cron이 `/api/push/dispatch`를 호출합니다. 로컬에서는 `node scripts/push-loop.mjs`를 켜 두면 됩니다.

## 배포하기 (Vercel)

이 폴더를 저장소로 올려 Vercel에서 불러온 뒤, `.env.example`의 변수를 모두 등록합니다. `SITE_URL`은 배포 주소로 바꿉니다.

공개하기 전에 확인할 것:

- OpenAI 프로젝트에 월 지출 한도 설정
- Supabase에 자체 SMTP 연결 (기본 메일은 발송량이 매우 적음)
- 가입 봇 방지(CAPTCHA)와 Vercel 방화벽의 IP별 요청 제한
- 개인정보 처리방침과 이용약관, 회원 탈퇴 기능

## 명령어

| 명령어 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm test` | DB 권한, RLS, 생성 한도, 글자 수 계산 테스트 (Docker 불필요) |
| `npm run lint` | 코드 검사 |
| `npm run build` | 프로덕션 빌드 |

## 데이터가 저장되는 곳

| 데이터 | 위치 |
| --- | --- |
| 협찬, 사이트, 사용 횟수, 작성 지침 | Supabase |
| 느낀 점, 설정, 사진 설명, 초안 | 브라우저 localStorage |
| 사진 원본과 순서 | 브라우저 IndexedDB |

초안과 사진은 작성한 기기에만 있습니다. 다른 기기로 옮기려면 ZIP으로 내려받으세요.

무료 생성 횟수의 기본값은 월 20회입니다. `profiles.monthly_quota`에서 사용자별로 바꿀 수 있습니다.
