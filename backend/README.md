# Etkinlix Backend

Etkinlix API, Node.js, Express, Sequelize ve PostgreSQL ile çalışır. Aşağıdaki komutları Windows PowerShell'de proje kökünden başlayarak çalıştırın. Node.js 22 veya 24 ve çalışan bir PostgreSQL sunucusu gerekir.

## 1. Bağımlılıklar ve veritabanı bağlantısı

```powershell
Set-Location .\backend
npm ci
```

pgAdmin'de `etkinlix_db` adında bir veritabanı oluşturun. `backend/.env` dosyasında kendi PostgreSQL bağlantı bilgilerinizi ve yerel JWT anahtarınızı tanımlayın.
`backend/.env.example` dosyası örnek yapılandırma şablonu olarak kullanılabilir.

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
npm run db:test
```

## 2. Tablolar ve migration dosyaları

PostgreSQL üzerinde veritabanı oluşturulduktan ve `.env` dosyası yapılandırıldıktan sonra backend klasöründe aşağıdaki komutu çalıştırın:

```powershell
npm run db:setup
```

Bu komut Sequelize ile temel tabloları oluşturur ve migrations klasöründeki yedi SQL dosyasını sırasıyla çalıştırır.

### Veritabanı komutları

| Komut | Açıklama |
| --- | --- |
| `npm run db:test` | PostgreSQL bağlantısını test eder. |
| `npm run db:sync` | Temel tabloları oluşturur. |
| `npm run db:migrate` | Migration dosyalarını çalıştırır. |
| `npm run db:setup` | Tablo oluşturma ve migration işlemlerini birlikte gerçekleştirir. |

Kurulum işlemi ayrı ve boş bir test veritabanında doğrulanmıştır. Toplam 10 tablonun başarıyla oluşturulduğu ve kurulum komutunun ikinci kez hatasız çalıştığı görülmüştür.

Yeni kurulumda başlangıç verileri otomatik olarak eklenmez. Mevcut veritabanlarında işlem öncesinde yedek alınması önerilir.
### Örnek Veri Yükleme (Database Seeding)

Veritabanı kurulumu tamamlandıktan sonra örnek verileri yüklemek için:

```bash
npm run db:seed
```

Bu komut ile:

- 9 etkinlik kategorisi
- 6 etkinlik mekânı
- 10 örnek etkinlik
- 11 bilet kaydı
- Demo yönetici ve katılımcı hesapları

oluşturulur.

Demo hesaplarının şifreleri ilk çalıştırmada rastgele üretilir,
terminalde gösterilir ve bcrypt ile hashlenerek saklanır.

İşlemler Sequelize transaction içerisinde gerçekleştirilir.
Komut tekrar çalıştırıldığında aynı örnek kayıtlar çoğaltılmaz
ve mevcut kayıtlar silinmez.

Seed işlemi yerel geliştirme ve demo ortamları için tasarlanmıştır.


## 3. API'yi başlatma ve kontrol

`backend` klasöründe API'yi başlatın.

```powershell
npm start
```

İkinci bir PowerShell penceresinde servis ve etkinlik listesi yanıtlarını kontrol edin. `.env` içinde farklı bir port seçtiyseniz `$api` değerini güncelleyin. Yeni veritabanında etkinlik listesinin boş dönmesi normaldir.

```powershell
$api = 'http://127.0.0.1:3000'
Invoke-RestMethod "$api/status"
Invoke-RestMethod "$api/events"
```

## Entegrasyon için başlıca rotalar

## 4. REST API Dokümantasyonu

API temel adresi: `http://localhost:3000`

İstek ve yanıtlar JSON formatındadır. Oturum gerektiren isteklerde giriş sonucunda alınan JWT, `Authorization: Bearer <token>` başlığı ile gönderilir.

### 4.1. Kullanıcı ve kimlik doğrulama

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| POST | `/signup` | Yeni kullanıcı oluşturma | Herkese açık |
| POST | `/login` | Kullanıcı girişi ve JWT üretimi | Herkese açık |
| POST | `/logout` | Mevcut oturumu sonlandırma | Oturum gerekli |
| GET | `/users/me` | Kullanıcı profil bilgileri | Oturum gerekli |
| GET | `/users/me/reviews` | Kullanıcının değerlendirmeleri | Oturum gerekli |
| GET | `/users/me/interests` | Kullanıcının ilgi alanları | Oturum gerekli |
| PUT | `/users/me/interests` | İlgi alanlarını güncelleme | Oturum gerekli |

Şifreler bcrypt ile hashlenerek saklanır. JWT geçerlilik süresi 2 saattir. Çıkış işlemi sonucunda mevcut token geçersiz hale getirilir. Aynı hesabın diğer oturumları açık kalır.

### 4.2. Kategori yönetimi

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/categories` | Kategorileri listeleme | Herkese açık |
| POST | `/categories` | Kategori oluşturma | ADMIN |
| PATCH | `/categories/:categoryId` | Kategori güncelleme | ADMIN |
| DELETE | `/categories/:categoryId` | Kategori silme | ADMIN |

### 4.3. Mekân yönetimi

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/locations` | Mekânları listeleme | Herkese açık |
| POST | `/locations` | Mekân oluşturma | ADMIN |
| PATCH | `/locations/:locationId` | Mekân güncelleme | ADMIN |
| DELETE | `/locations/:locationId` | Mekân silme | ADMIN |

Mekân bilgilerinde hava durumu entegrasyonu için enlem ve boylam değerleri kullanılabilir.

### 4.4. Etkinlik yönetimi

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/events` | Etkinlikleri listeleme | Herkese açık |
| GET | `/events/:eventId` | Etkinlik detaylarını görüntüleme | Herkese açık |
| GET | `/events/recommendations` | Kişiselleştirilmiş etkinlik önerileri | Oturum gerekli |
| POST | `/events` | Etkinlik oluşturma | ADMIN |
| PUT | `/events/:eventId` | Etkinlik güncelleme | ADMIN |
| PATCH | `/events/:eventId/cancel` | Etkinliği iptal etme | ADMIN |
| DELETE | `/events/:eventId` | Etkinliği silme | ADMIN |

Etkinlik iptali sırasında ilgili katılım kayıtları ve ödeme durumları güncellenir. İptal ve silme işlemleri birbirinden farklıdır.
#### İlk bilet ile etkinlik oluşturma

`POST /events` endpoint'inde kategori, mekân, kapasite ve ilk bilet bilgileri zorunludur.

Örnek JSON isteği:

```json
{
  "title": "Konser Etkinliği",
  "description": "Örnek etkinlik",
  "event_date": "2027-02-15",
  "start_time": "14:00",
  "end_time": "17:00",
  "organizer_id": 1,
  "category_id": 2,
  "location_id": 2,
  "capacity": 100,
  "is_outdoor": false,
  "initial_ticket": {
    "ticket_type": "Genel",
    "price": 150,
    "total_quantity": 80
  }
}
```

- Bilet türü boş bırakılamaz.
- Bilet fiyatı sıfırdan büyük olmalıdır.
- Bilet adedi pozitif tam sayı olmalıdır.
- Bilet adedi etkinlik kapasitesini aşamaz.
- Organizatör, kategori ve mekân kimlikleri veritabanında mevcut olmalıdır.

Etkinlik ve ilk bilet tek bir Sequelize transaction içerisinde oluşturulur. Bilet oluşturma işlemi başarısız olursa etkinlik kaydı da geri alınır.

Başarılı işlemlerde HTTP 201, geçersiz verilerde HTTP 400 yanıtı döndürülür. Mevcut etkinlik düzenleme ve sonradan bilet ekleme endpoint'leri çalışmaya devam eder.

### 4.5. Bilet yönetimi

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| POST | `/events/:eventId/tickets` | Bilet türü oluşturma | ADMIN |
| PATCH | `/events/:eventId/tickets/:ticketId` | Bilet bilgilerini güncelleme | ADMIN |
| DELETE | `/events/:eventId/tickets/:ticketId` | Bilet türünü silme | ADMIN |

Bilet fiyatı ve kontenjan bilgileri backend tarafından doğrulanır. Eş zamanlı kayıt işlemlerinde stok tutarlılığını korumak için veritabanı transaction ve kilitleme mekanizmaları kullanılır.

### 4.6. Katılım işlemleri

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| POST | `/events/:eventId/registrations` | Etkinliğe katılım kaydı oluşturma | Oturum gerekli |
| GET | `/events/registrations/me` | Kullanıcının katılım kayıtları | Oturum gerekli |
| PATCH | `/events/:eventId/registrations/:registrationId/cancel` | Katılım kaydını iptal etme | Kayıt sahibi |

Örnek katılım isteği:

```json
{
  "ticket_id": 1,
  "quantity": 3
}
```

`quantity` gönderilmezse 1 kabul edilir. Ödeme tutarı bilet birim fiyatı ile adedin çarpımıdır. Katılım iptal edildiğinde alınan bilet adedi stoğa geri eklenir.

### 4.7. Ödeme ve iade işlemleri

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/events/:eventId/registrations/:registrationId/payment` | Ödeme bilgilerini görüntüleme | Oturum gerekli |
| POST | `/events/:eventId/registrations/:registrationId/payment` | Ödeme işlemini başlatma | Oturum gerekli, test modu |
| POST | `/events/:eventId/registrations/:registrationId/payment/simulate` | Ödeme sonucunu simüle etme | Oturum gerekli, test modu |
| POST | `/events/:eventId/registrations/:registrationId/test-payment` | Yönetici test ödemesi | ADMIN, test modu |

Test ödeme işlemleri için yerel `.env` dosyasında `ENABLE_TEST_PAYMENTS=true` ayarlanmalı ve API yeniden başlatılmalıdır. Ödeme sistemi simülasyon amaçlıdır; gerçek para transferi gerçekleştirmez.

`GET /events/registrations/me` yanıtında katılım kayıtlarıyla birlikte `payments` dizisi döndürülür.

Örnek ödeme bilgisi:

```json
{
  "payments": [
    {
      "payment_id": 13,
      "status": "SUCCESS",
      "amount": "100.00",
      "refunded_at": "2026-12-23T21:42:14.918Z"
    }
  ]
}
```

`refunded_at` alanı iade kaydının zamanını gösterir. İade yapılmamışsa `null` değerindedir. Ödeme kaydı bulunmuyorsa `payments` boş dizi olarak döner.

### 4.8. Etkinlik değerlendirmeleri

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/events/:eventId/reviews` | Etkinlik değerlendirmelerini listeleme | Herkese açık |
| POST | `/events/:eventId/reviews` | Değerlendirme oluşturma | Onaylı katılım gerekli |
| PATCH | `/events/:eventId/reviews/:reviewId` | Değerlendirme güncelleme | Değerlendirme sahibi |

Örnek değerlendirme isteği:

```json
{
  "rating": 5,
  "comment": "Etkinlik çok güzeldi."
}
```

Puan 1 ile 5 arasında bir tam sayı olmalıdır. Yorum en fazla 1000 karakter içerebilir. Gelecekteki veya iptal edilmiş etkinliklere değerlendirme yapılamaz. Bir kullanıcı aynı etkinlik için yalnızca bir değerlendirme oluşturabilir.

### 4.9. Hava durumu entegrasyonu

| Metot | Endpoint | Açıklama | Erişim |
| --- | --- | --- | --- |
| GET | `/events/:eventId/weather` | Etkinlik hava durumu tahmini | Herkese açık |
| GET | `/events/:eventId/weather/me` | Katılımcıya özel hava durumu bilgileri | Oturum gerekli |

Open-Meteo API kullanılarak açık hava etkinlikleri için sıcaklık, yağış olasılığı ve rüzgâr bilgileri alınır. Riskli hava koşullarında uyarılar oluşturulur. Harici API isteklerini azaltmak için önbellekleme kullanılır.

### 4.10. Kişiselleştirilmiş etkinlik önerileri

`GET /events/recommendations` endpoint'i kullanıcının ilgi alanları, geçmiş katılımları ve değerlendirme puanlarına göre etkinlik önerileri oluşturur.

İlgi alanlarını güncellemek için `PUT /users/me/interests` endpoint'i kullanılır.

Örnek istek:

```json
{
  "category_ids": [2, 4]
}
```

Boş bir `category_ids` dizisi gönderilerek kullanıcının ilgi alanları temizlenebilir.

## 5. HTTP durum kodları

| Kod | Açıklama |
| --- | --- |
| 200 | İşlem başarılı |
| 201 | Yeni kaynak oluşturuldu |
| 400 | Geçersiz istek veya veri |
| 401 | Kimlik doğrulama başarısız veya oturum geçersiz |
| 403 | İşlem için yeterli yetki bulunmuyor |
| 404 | İstenen kaynak bulunamadı |
| 409 | İşlem mevcut kaynak durumuyla çakışıyor |
| 413 | İstek gövdesi izin verilen boyutu aşıyor |
| 429 | İzin verilen istek sayısı aşıldı |
| 500 | Sunucu içi hata |
| 502 | Harici servis iletişim hatası |

Backend tarafında veri doğrulama, rol kontrolü ve kaynak sahipliği kontrolleri uygulanır. Hatalı işlemlerde uygun HTTP durum kodları ve açıklayıcı hata mesajları döndürülür.
## 6. Güvenlik Önlemleri

Etkinlix API'de temel web uygulaması güvenlik risklerine karşı aşağıdaki önlemler uygulanmaktadır:

- **Kimlik doğrulama:** JWT ve Bearer token kullanılır. Token imzası, algoritması ve geçerlilik süresi doğrulanır.
- **Şifre güvenliği:** Kullanıcı şifreleri bcrypt ile hashlenerek saklanır.
- **Yetkilendirme:** ADMIN ve PARTICIPANT rolleri ile kaynak sahipliği kontrolleri uygulanır.
- **Oturum güvenliği:** Çıkış yapılan oturumların token özetleri veritabanında saklanarak yeniden kullanımları engellenir.
- **SQL Injection:** Sequelize ORM, parametreli SQL sorguları ve veri türü doğrulamaları kullanılır.
- **HTTP güvenlik başlıkları:** Helmet ile güvenlik başlıkları yapılandırılır.
- **CORS:** Varsayılan olarak `http://localhost:4200` ve `http://127.0.0.1:4200` adreslerine izin verilir. İzin verilen adresler `FRONTEND_ORIGINS` ortam değişkeniyle düzenlenebilir.
- **Rate limiting:** Giriş ve kayıt endpoint'leri için IP başına 15 dakikada toplam 30 istek sınırı uygulanır.
- **İstek boyutu:** JSON istek gövdesi 100 KB ile sınırlandırılır.
- **XSS:** Angular'ın yerleşik güvenlik mekanizmalarından yararlanılır. Temel kaynak kod taramasında riskli DOM işlemleri ve sanitizasyonu devre dışı bırakan kullanımlar tespit edilmemiştir.
- **Hassas bilgiler:** Veritabanı bağlantı bilgileri ve JWT anahtarı `.env` dosyasında saklanır. Bu dosya Git tarafından yok sayılır.

### 6.1. Güvenlik Testleri

| Test | Gerçekleşen sonuç | Durum |
| --- | --- | --- |
| Helmet güvenlik başlıkları | HTTP yanıtında güvenlik başlıkları görüntülendi | Başarılı |
| İzin verilen CORS origin'i | Access-Control-Allow-Origin başlığı döndürüldü | Başarılı |
| İzin verilmeyen CORS origin'i | CORS izin başlığı döndürülmedi | Başarılı |
| Rate limiting | 31. giriş isteğinde HTTP 429 döndürüldü | Başarılı |
| SQL Injection kod incelemesi | İncelenen ham sorgularda güvenli parametre kullanımı ve doğrulamalar görüldü | Başarılı |
| Hassas dosya kontrolü | `.env` dosyasının Git tarafından yok sayıldığı doğrulandı | Başarılı |
| Giriş entegrasyonu | Güvenlik güncellemeleri sonrasında kullanıcı girişi gerçekleştirildi | Başarılı |
| Temel XSS kaynak kod taraması | Aranan riskli kod kalıpları bulunmadı | Başarılı |

### 6.2. Bağımlılık Güvenliği

`npm audit` ile bağımlılık güvenlik kontrolü gerçekleştirilmiştir. İlk taramada üç orta seviyeli güvenlik uyarısı tespit edilmiştir. `npm audit fix` sonrasında semver güvenlik açığı giderilmiş ve uyarı sayısı ikiye düşürülmüştür.

Kalan uyarılar Sequelize'in uuid bağımlılığıyla ilişkilidir. Önerilen zorunlu sürüm değişikliğinin uygulama uyumluluğunu bozma riski nedeniyle `npm audit fix --force` uygulanmamıştır.

Son taramada yüksek veya kritik seviyeli güvenlik açığı raporlanmamıştır. Kalan orta seviyeli uyarılar takip edilmelidir.