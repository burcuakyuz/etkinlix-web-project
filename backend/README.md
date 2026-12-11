# Etkinlix Backend

Etkinlix API, Node.js, Express, Sequelize ve PostgreSQL ile çalışır. Aşağıdaki komutları Windows PowerShell'de proje kökünden başlayarak çalıştırın. Node.js 22 veya 24 ve çalışan bir PostgreSQL sunucusu gerekir.

## 1. Bağımlılıklar ve veritabanı bağlantısı

```powershell
Set-Location .\backend
npm ci
```

pgAdmin'de `etkinlix_db` adında bir veritabanı oluşturun. `backend/.env` dosyasında kendi PostgreSQL bağlantı bilgilerinizi ve yerel JWT anahtarınızı tanımlayın.

```dotenv
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=etkinlix_db
DB_USER=postgres
DB_PASSWORD="kendi-postgresql-parolaniz"
JWT_SECRET=kendi-rastgele-jwt-anahtariniz
ENABLE_TEST_PAYMENTS=false
```

Rastgele bir JWT anahtarı üretmek için `node -p "require('node:crypto').randomBytes(32).toString('hex')"` komutunu kullanabilirsiniz. `.env` yerel kalır ve Git tarafından yok sayılır.

```powershell
node test-db.js
```

## 2. Tablolar ve migration dosyaları

Yeni ve boş bir veritabanında önce temel tabloları oluşturun.

```powershell
node sync-db.js
```

pgAdmin Query Tool'u `etkinlix_db` üzerinde açın. `backend/migrations` altındaki dosyaları aşağıdaki sırayla, her birini ayrı ayrı çalıştırın.

1. `001_create_event_reviews.sql`
2. `002_add_event_weather_fields.sql`
3. `003_add_payment_refunded_at.sql`
4. `004_add_location_coordinate_checks.sql`
5. `005_create_user_interests.sql`
6. `006_create_revoked_tokens.sql`
7. `007_add_registration_quantity.sql`

Mevcut bir veritabanında yalnızca eksik migration dosyalarını uygulayın. `002` ile eklenen `locations_coordinates_pair` kısıtı varsa bu dosya zaten uygulanmıştır. `sync-db.js` mevcut tabloların eksik sütunlarını tamamlamak için kullanılmaz.

## 3. API'yi başlatma ve kontrol

`backend` klasöründe API'yi başlatın.

```powershell
node app.js
```

İkinci bir PowerShell penceresinde servis ve etkinlik listesi yanıtlarını kontrol edin. `.env` içinde farklı bir port seçtiyseniz `$api` değerini güncelleyin. Yeni veritabanında etkinlik listesinin boş dönmesi normaldir.

```powershell
$api = 'http://127.0.0.1:3000'
Invoke-RestMethod "$api/status"
Invoke-RestMethod "$api/events"
```

## Entegrasyon için başlıca rotalar

Giriş yapmak için `POST /login` kullanılır. Giriş yanıtındaki `token`, oturum gerektiren isteklerde `Authorization: Bearer <token>` başlığıyla gönderilir.
`POST /logout`, `Authorization: Bearer <token>` ile çağrılır ve mevcut oturumu kapatır. Kapatılan token ile korumalı bir rotaya yapılan sonraki istek `401` döner. Aynı hesabın diğer oturumları açık kalır.
`POST /events/:eventId/registrations` isteğinde `{"ticket_id":1,"quantity":3}` gövdesiyle aynı bilet türünden 3 adet alınabilir. `quantity` gönderilmezse 1 kabul edilir. Ödeme tutarı birim fiyat ile adedin çarpımıdır. Katılım iptal edildiğinde alınan adet stoğa geri eklenir.
| İşlem | Rota | Erişim |
| --- | --- | --- |
| Etkinlik listesi | `GET /events` | Herkese açık |
| Etkinlik önerileri | `GET /events/recommendations` | Oturum gerekli |
| Hava durumu | `GET /events/:eventId/weather` | Herkese açık |
| Etkinliğe kayıt | `POST /events/:eventId/registrations` | Oturum gerekli |
| Kendi kayıtlarını listeleme | `GET /events/registrations/me` | Oturum gerekli |
| Kendi kaydını iptal etme | `PATCH /events/:eventId/registrations/:registrationId/cancel` | Oturum gerekli |
| Etkinlik değerlendirmelerini listeleme | `GET /events/:eventId/reviews` | Herkese açık |
| Değerlendirme ekleme | `POST /events/:eventId/reviews` | Onaylı katılım gerekli |
| Kendi değerlendirmelerini listeleme | `GET /users/me/reviews` | Oturum gerekli |
| Kendi değerlendirmesini düzenleme | `PATCH /events/:eventId/reviews/:reviewId` | Değerlendirme sahibi |

Test ödemesi için yerel `.env` dosyasında `ENABLE_TEST_PAYMENTS=true` ayarlanır ve API yeniden başlatılır. `POST /events/:eventId/registrations/:registrationId/test-payment` yönetici oturumu gerektirir ve simülasyon yapar.
