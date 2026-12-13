#!/bin/bash
# نشر الـ backend على cPanel: يسحب آخر كود، يثبّت الحزم، يبني، ثم يعيد تشغيل التطبيق.
# التشغيل من Terminal الاستضافة:   bash ~/repo/business-future-backend/deploy.sh
# عدّل المتغيرين التاليين إن اختلف مسار مشروعك أو إصدار Node.
set -e

APP_DIR="/home/nafir/repo/business-future-backend"
NODE_ENV_ACTIVATE="/home/nafir/nodevenv/repo/business-future-backend/20/bin/activate"
BRANCH="main"

# تفعيل بيئة Node التي أنشأها cPanel (Node.js App)
source "$NODE_ENV_ACTIVATE"
cd "$APP_DIR"

echo "==> سحب آخر تحديث من GitHub ($BRANCH)"
git pull origin "$BRANCH"

echo "==> تثبيت الحزم (مع الحزم التطويرية لأن البناء يحتاجها)"
npm ci --include=dev || npm install --include=dev

echo "==> بناء المشروع"
npm run build

echo "==> إعادة تشغيل التطبيق"
mkdir -p tmp
touch tmp/restart.txt

echo "تم النشر بنجاح"