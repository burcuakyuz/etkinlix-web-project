# Etkinlix – Etkinlik Yönetim Sistemi

Etkinlix, kullanıcıların etkinlikleri keşfetmesini, bilet satın almasını, katılım kayıtlarını yönetmesini ve katıldıkları etkinlikleri değerlendirmesini sağlayan full-stack bir web uygulamasıdır.

Proje, Sivas Cumhuriyet Üniversitesi Bilgisayar Mühendisliği Bölümü İnternet Programlama dersi kapsamında geliştirilmiştir.

## Projenin Amacı

Etkinlik organizasyonu ve katılım süreçlerini tek bir platform üzerinden yönetmek, kullanıcıların ilgi alanlarına uygun etkinlikleri keşfetmesini sağlamak ve yöneticilerin etkinlik yönetim süreçlerini kolaylaştırmak amaçlanmaktadır.

## Temel Özellikler

### Katılımcı İşlemleri

- Kullanıcı kaydı, giriş ve güvenli çıkış
- Etkinlik listeleme, arama ve filtreleme
- Etkinlik detaylarını görüntüleme
- Bilet satın alma ve katılım yönetimi
- Simülasyon tabanlı ödeme ve iade işlemleri
- Etkinlik değerlendirmeleri
- Kullanıcı profil yönetimi kapsamında kişisel bilgileri ve katılım geçmişini görüntüleme

### Yönetici İşlemleri

- Etkinlik oluşturma ve güncelleme
- Etkinlik iptal ve silme işlemleri
- Kategori ve mekân yönetimi
- Bilet türü, fiyat ve kontenjan yönetimi

### Gelişmiş Backend Özellikleri

- Kullanıcı ilgi alanlarına ve geçmiş katılımlarına göre kişiselleştirilmiş etkinlik önerileri
- Open-Meteo API ile gerçek hava durumu entegrasyonu
- Riskli hava koşullarına yönelik uyarılar
- Çoklu bilet alımı
- Otomatik kontenjan kontrolü
- Eş zamanlı bilet alımlarında veri bütünlüğünün korunması
- Katılım ve etkinlik iptallerinde ödeme ve iade kayıtlarının yönetilmesi

## Kullanılan Teknolojiler

| Katman | Teknolojiler |
| --- | --- |
| Frontend | Angular, TypeScript, HTML, CSS |
| Backend | Node.js, Express.js |
| Veritabanı | PostgreSQL |
| ORM | Sequelize |
| Kimlik doğrulama | JWT, bcrypt |
| Güvenlik | Helmet, CORS, express-rate-limit |
| Harici API | Open-Meteo |
| Versiyon kontrolü | Git, GitHub |
| Dokümantasyon | Markdown, GitBook |

## Sistem Mimarisi

Proje, istemci-sunucu mimarisine uygun olarak geliştirilmiştir.

```text
Angular Frontend
       |
       | HTTP / REST API / JSON
       |
Node.js + Express.js Backend
       |
       | Sequelize ORM
       |
PostgreSQL Veritabani
```

Frontend, REST API üzerinden backend ile iletişim kurar. Backend, iş mantığını, kimlik doğrulama işlemlerini, yetkilendirmeyi ve veritabanı erişimini yönetir.

## Proje Yapısı

```text
etkinlix-web-project/
├── backend/
│   ├── authorization/
│   ├── categories/
│   ├── common/
│   ├── events/
│   ├── locations/
│   ├── migrations/
│   ├── app.js
│   ├── package.json
│   └── README.md
├── frontend/
│   ├── src/
│   ├── angular.json
│   └── package.json
└── README.md
```

## Kurulum ve Çalıştırma

### Gereksinimler

- Node.js 22 veya 24
- npm
- PostgreSQL
- Git

### 1. Projeyi klonlama

```bash
git clone https://github.com/burcuakyuz/etkinlix-web-project.git
cd etkinlix-web-project
```

### 2. Backend kurulumu

PostgreSQL üzerinde `etkinlix_db` adında bir veritabanı oluşturun.

```bash
cd backend
npm ci
```

`backend/.env.example` dosyasını `.env` adıyla kopyalayın ve kendi veritabanı bağlantı bilgilerinizi yapılandırın.

```bash
npm run db:test
npm run db:setup
npm start
```

API adresi: http://localhost:3000

Ayrıntılı kurulum bilgileri için [Backend Kurulum ve API Dokümantasyonu](backend/README.md) dosyasını inceleyebilirsiniz.



### 3. Frontend kurulumu

Proje kök dizininden ayrı bir terminal açın:

```bash
cd frontend
npm ci
npm start
```

Uygulama adresi: http://localhost:4200

## Güvenlik

- JWT tabanlı kimlik doğrulama
- bcrypt ile güvenli şifre saklama
- Rol tabanlı yetkilendirme
- Parametreli SQL sorguları ve ORM kullanımı
- Helmet ile HTTP güvenlik başlıkları
- CORS origin sınırlandırması
- Giriş ve kayıt işlemlerinde rate limiting
- Backend veri doğrulama mekanizmaları
- Hassas yapılandırma bilgilerinin ortam değişkenlerinde saklanması

Ayrıntılı güvenlik önlemleri, test sonuçları ve bilinen bağımlılık uyarıları backend README dosyasında açıklanmıştır.

## Test Süreci

Proje geliştirme sürecinde manuel arayüz testleri, REST API testleri, veritabanı kontrolleri ve entegrasyon testleri gerçekleştirilmiştir.

Frontend ve backend geliştirmeleri ayrı çalışma ortamlarında yürütülmüş, birleştirme öncesinde entegrasyon branch'i üzerinden kontroller yapılmıştır.

## Proje Ekibi

| Ekip Üyesi | Sorumluluk |
| --- | --- |
| Burcu Akyüz | Backend geliştirme, REST API, güvenlik ve entegrasyon |
| Melike Biber | Frontend geliştirme ve kullanıcı arayüzü |
| Beren Aslan | Veritabanı tasarımı ve dokümantasyon |

## Dokümantasyon

- [Backend Kurulum ve API Dokümantasyonu](backend/README.md)
- [Etkinlix GitBook Dokümantasyonu](https://melike-projects.gitbook.io/etkinlix-dokumantasyonu)
- [GitHub Proje Deposu](https://github.com/burcuakyuz/etkinlix-web-project)

## Not

Bu proje eğitim amaçlı geliştirilmiştir. Ödeme ve iade işlemleri simülasyon tabanlıdır ve gerçek para transferi gerçekleştirmez.