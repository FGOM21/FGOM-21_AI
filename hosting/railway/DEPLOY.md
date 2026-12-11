# نشر FGOM21 AI على Railway

## 1) ارفع المشروع إلى GitHub
تأكد أن `.env` غير مرفوع (موجود في `.gitignore` و`.dockerignore`).

## 2) أنشئ الخدمة الرئيسية (المنصة)
1. Railway → New Project → Deploy from GitHub repo.
2. يقرأ تلقائيًا `railway.json` و`Dockerfile` (الفحص الصحي: `/api/health`).
3. Settings → Networking → Generate Domain (أو أضف دومينك الخاص).
4. أضف **Volume** مربوطًا على `/app/.data` لحفظ المواقع المستضافة والإحصائيات،
   ثم عيّن `FGOM_HOSTING_DATA_PATH=/app/.data`.

## 3) متغيرات البيئة (Variables)
| المتغير | ملاحظة |
|---|---|
| `GEMINI_API_KEY` | مطلوب |
| `APP_URL` | رابط https العام للمنصة |
| `PLATFORM_CREDENTIALS_ENCRYPTION_KEY` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `ARCJET_KEY` | اختياري (حماية) |
| `SUPABASE_*` / `VITE_SUPABASE_*` | اختياري (الحسابات) |
| `GITHUB_/VERCEL_/SUPABASE_OAUTH_*` | اختياري، وسجّل callback: `https://<domain>/api/platform/oauth/<provider>/callback` |
| `NETLIFY_ACCESS_TOKEN` | اختياري |

> لا تضع `PORT`، فـ Railway يحدده تلقائيًا.

## 4) (اختياري) خدمة VS Code
1. New Service → نفس المستودع → Settings → Dockerfile Path = `hosting/railway/vscode.Dockerfile`.
2. عيّن `VSCODE_CONNECTION_TOKEN` بقيمة عشوائية قوية **في الخدمتين**.
3. في المنصة: `VSCODE_PROXY_HOST=<اسم الخدمة>.railway.internal` و`VSCODE_PROXY_PORT=3000`.
4. أبقِها خاصة (بدون دومين عام).

## 5) التحقق
افتح `https://<domain>/api/health` ويجب أن يرجع حالة سليمة.
