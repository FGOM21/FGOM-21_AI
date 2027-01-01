# FGOM21 AI

## Genel Bakış

FGOM21 AI, yazılım mühendisliği ve etkileşimli web geliştirme için açık kaynaklı, tarayıcı tabanlı bir çalışma alanıdır. Yapay zekâ sohbetini, uygulama oluşturmayı, UI/UX araçlarını, görsel araştırmayı, canlı medya araçlarını, GitHub keşfini ve güvenlik incelemelerini tek arayüzde birleştirir.

## Temel Özellikler

- Masaüstü, tablet ve mobil önizlemeli uygulama oluşturucu.
- Kodlama, analiz, araştırma ve yazma için yapay zekâ sohbeti.
- Proje tasarım kurallarına uygun UI/UX stüdyosu.
- Yapılandırmaya göre ses, ekran paylaşımı ve kamera.
- Etkileşimli 3D GitHub gezgini.
- VS Code benzeri entegre düzenleyici.
- OWASP odaklı güvenlik kontrolleri.
- Yerel gizlilik ve şifreli aktarım anahtarları.
- 12 dil desteği.

## Yerel Kurulum

```bash
git clone https://github.com/FGOM21/FGOM-21_AI.git
cd FGOM-21_AI
npm install
cp .env.example .env
npm run build
NODE_ENV=production node dist/server.cjs
```

Tarayıcıda `http://localhost:3001/` adresini açın.

## Lisans

[MIT Lisansı](../LICENSE) ile yayınlanmıştır.
