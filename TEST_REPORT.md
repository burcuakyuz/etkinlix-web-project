# Etkinlix – Test ve Entegrasyon Raporu

## 1. Testin Amacı

Etkinlix uygulamasının işlevsel gereksinimlerini, frontend ve backend entegrasyonunu, veritabanı bütünlüğünü, hata yönetimini ve temel güvenlik mekanizmalarını doğrulamak amacıyla testler gerçekleştirilmiştir.

## 2. Test Ortamı

| Bileşen | Test Ortamı |
| --- | --- |
| İşletim sistemi | Windows |
| Frontend | Angular |
| Backend | Node.js ve Express.js |
| Veritabanı | PostgreSQL 17 |
| Veritabanı kontrolü | pgAdmin 4 |
| API testleri | PowerShell |
| Arayüz testleri | Google Chrome |
| Responsive testleri | Chrome Developer Tools |
| Versiyon kontrolü | Git ve GitHub |
| Entegrasyon branch'i | integration-test |

## 3. İşlevsel Testler

### 3.1. Kimlik Doğrulama ve Yetkilendirme

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| Kullanıcı kaydı | Kullanıcı hesabının oluşturulması | Başarılı |
| Geçerli bilgilerle giriş | JWT oluşturulması ve oturum açılması | Başarılı |
| Eksik giriş bilgileri | HTTP 400 yanıtı | Başarılı |
| Kullanıcı profilini görüntüleme | Hesap bilgilerinin getirilmesi | Başarılı |
| Süresi dolmuş token | İsteğin reddedilmesi | Başarılı |

### 3.2. Etkinlik ve Bilet Yönetimi

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| Etkinlik listeleme | Veritabanındaki etkinliklerin getirilmesi | Başarılı |
| Etkinlik detayları | İlgili etkinliğin bilgilerinin görüntülenmesi | Başarılı |
| Etkinlik oluşturma | Yeni etkinlik kaydının oluşturulması | Başarılı |
| Etkinlik güncelleme | Bilgilerin güncellenmesi | Başarılı |
| Bilet türü oluşturma | Fiyat ve kontenjan bilgilerinin kaydedilmesi | Başarılı |
| Çoklu bilet alımı | Adet kadar kontenjan düşülmesi | Başarılı |
| Eş zamanlı bilet alımı | Kontenjanın aşılmasının engellenmesi | Başarılı |
| Yönetici tarafından etkinlik iptali | Etkinlik durumunun CANCELLED olması | Başarılı |

### 3.3. Ödeme, Katılım ve İade İşlemleri

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| Katılım kaydı oluşturma | PENDING durumunda kayıt oluşturulması | Başarılı |
| Başarılı test ödemesi | Katılımın CONFIRMED olması | Başarılı |
| Çoklu bilet ödeme tutarı | Birim fiyat ile adedin çarpılması | Başarılı |
| Onaylanmış katılımı iptal etme | Katılımın CANCELLED olması | Başarılı |
| İade işlemi | refunded_at alanının güncellenmesi | Başarılı |
| Ödeme bekleyen kaydı iptal etme | Ödemenin FAILED olması | Başarılı |
| İptal sonrası kontenjan | Biletlerin stoğa geri eklenmesi | Başarılı |
| Katılım geçmişi | Kullanıcıya ait kayıtların getirilmesi | Başarılı |
| Ödeme ve iade bilgilerinin API üzerinden alınması | payments dizisinin döndürülmesi | Başarılı |

Ödeme ve iade işlemleri simülasyon ortamında test edilmiştir. Gerçek para transferi yapılmamaktadır.

### 3.4. Değerlendirme İşlemleri

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| Geçmiş etkinliği değerlendirme | Onaylı katılımcının değerlendirme ekleyebilmesi | Başarılı |
| Gelecekteki etkinliği değerlendirme | İsteğin reddedilmesi | Başarılı |
| Katılınmayan etkinliği değerlendirme | İsteğin reddedilmesi | Başarılı |
| Tekrarlanan değerlendirme | İkinci değerlendirmenin engellenmesi | Başarılı |
| Değerlendirme güncelleme | Puan ve yorumun güncellenmesi | Başarılı |
| Geçersiz puan | 1–5 aralığı dışındaki veya tam sayı olmayan puanların reddedilmesi | Başarılı |
| Yorum uzunluğu kontrolü | 1000 karakter sınırının uygulanması | Başarılı |
| Başkasının değerlendirmesini güncelleme | Yetkisiz işlemin engellenmesi | Başarılı |
| Ortalama puan hesaplama | Güncel değerlendirmelerin ortalamaya yansıması | Başarılı |

### 3.5. İlgi Alanları

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| İlgi alanlarını listeleme | Kullanıcıya ait kategorilerin getirilmesi | Başarılı |
| İlgi alanı ekleme | Seçilen kategorilerin kaydedilmesi | Başarılı |
| İlgi alanlarını güncelleme | Eski seçimlerin yenileriyle değiştirilmesi | Başarılı |
| Geçersiz kategori gönderme | İsteğin reddedilmesi ve mevcut verilerin korunması | Başarılı |
| Tekrarlanan kategori gönderme | Mükerrer kayıt oluşmaması | Başarılı |
| İlgi alanlarını temizleme | Seçimlerin kaldırılması | Başarılı |

### 3.6. Hava Durumu Entegrasyonu

| Test | Beklenen sonuç | Durum |
| --- | --- | --- |
| Açık hava etkinliği | Open-Meteo API üzerinden tahmin alınması | Başarılı |
| Kapalı alan etkinliği | Hava durumu tahmini gerekmediğinin bildirilmesi | Başarılı |
| Tahmin aralığı dışındaki etkinlik | Uygun durum bilgisinin döndürülmesi | Başarılı |
| Katılımcı kontrolü | Onaylı katılım durumunun belirlenmesi | Başarılı |
| Normal hava koşulları | Gereksiz uyarı oluşturulmaması | Başarılı |

### 3.7. İlk Bilet, Transaction ve CRUD Testleri

24.12.2026 tarihinde etkinlik ve ilk bilet oluşturma işlemleri ile CRUD senaryoları test edilmiştir.

| Test | Gerçekleşen sonuç | Durum |
| --- | --- | --- |
| Etkinlik ve ilk bilet oluşturma | İki kayıt birlikte oluşturuldu | Başarılı |
| Zorunlu alan kontrolleri | Eksik kategori, mekân, kapasite ve ilk bilet bilgileri reddedildi | Başarılı |
| Geçersiz bilet bilgileri | Geçersiz tür, fiyat, adet ve kapasite aşımı reddedildi | Başarılı |
| Transaction rollback | Kontrollü bilet oluşturma hatasında etkinlik kaydı geri alındı | Başarılı |
| Etkinlik okuma | Etkinlik ve bilet bilgileri getirildi | Başarılı |
| Etkinlik güncelleme | Etkinlik açıklaması güncellendi | Başarılı |
| Etkinlik silme | Geçici test etkinliği ve ilişkili bileti silindi | Başarılı |
| Silinen etkinliği sorgulama | HTTP 404 yanıtı döndürüldü | Başarılı |
| Veritabanı doğrulaması | Etkinlik ve ilişkili bilet kayıt sayıları 0 olarak doğrulandı | Başarılı |

CRUD testinde 50 numaralı geçici etkinlik ve 47 numaralı bilet kullanılmıştır. Silme sonrasında PostgreSQL üzerinden her iki kaydın da kaldırıldığı doğrulanmıştır.

## 4. Veritabanı ve Veri Bütünlüğü Testleri

Veritabanı kayıtları pgAdmin üzerinden kontrol edilmiştir.

- Katılım ve ödeme durumlarının tutarlılığı incelenmiştir.
- İptal edilen katılımlarda kontenjanın geri yüklenmesi doğrulanmıştır.
- Başarılı ödeme sonrasındaki iptallerde iade tarihinin kaydedildiği görülmüştür.
- Eş zamanlı bilet alımında kontenjan aşımı engellenmiştir.
- Geçersiz ilgi alanı güncellemelerinde mevcut kayıtların korunduğu doğrulanmıştır.
- Mükerrer değerlendirme kayıtlarının oluşturulması engellenmiştir.

## 5. Güvenlik Testleri

| Test | Gerçekleşen sonuç | Durum |
| --- | --- | --- |
| JWT doğrulama | Geçersiz veya süresi dolmuş oturum reddedildi | Başarılı |
| Şifre doğrulama | bcrypt ile giriş gerçekleştirildi | Başarılı |
| Kaynak sahipliği kontrolü | Başkasına ait değerlendirme değiştirilemedi | Başarılı |
| Helmet | HTTP güvenlik başlıkları görüntülendi | Başarılı |
| CORS – izin verilen origin | İzin başlığı döndürüldü | Başarılı |
| CORS – izin verilmeyen origin | İzin başlığı döndürülmedi | Başarılı |
| Rate limiting | 31. giriş isteğinde HTTP 429 döndürüldü | Başarılı |
| SQL Injection kod incelemesi | İncelenen sorgularda parametre ve veri türü kontrolleri görüldü | Başarılı |
| Temel XSS kod taraması | Aranan riskli kod kalıpları bulunmadı | Başarılı |
| Ortam değişkenleri | .env dosyasının Git tarafından yok sayıldığı doğrulandı | Başarılı |

## 6. Frontend ve Responsive Tasarım Testleri

Uygulamanın incelenen sayfaları Chrome Developer Tools üzerinden farklı ekran boyutlarında kontrol edilmiştir.

Tablet ve iPhone 16 ekran boyutlarında menülerin, kartların, formların ve butonların ekran genişliğine uyum sağladığı görülmüştür.

Önceki entegrasyon sürümünde Angular production build işlemi başarıyla tamamlanmıştır. Derlemeyi engellemeyen paket boyutu ve CSS bütçesi uyarıları bulunmaktadır.

## 7. Hata Yönetimi

Backend tarafında veri doğrulama, kimlik doğrulama, yetkilendirme ve hata yakalama mekanizmaları kullanılmaktadır.

| HTTP kodu | Kullanım amacı |
| --- | --- |
| 200 | Başarılı işlem |
| 201 | Yeni kayıt oluşturulması |
| 400 | Geçersiz veya eksik istek |
| 401 | Geçersiz kimlik doğrulama |
| 403 | Yetkisiz işlem |
| 404 | Kaynağın bulunamaması |
| 409 | Veri veya işlem çakışması |
| 413 | İstek boyutu sınırının aşılması |
| 429 | İstek sayısı sınırının aşılması |
| 500 | Sunucu tarafında oluşan hata |
| 502 | Harici servis kaynaklı hata |

Bu tablo API'de kullanılan durum kodlarını açıklamaktadır. Bütün durum kodları için ayrı çalışma zamanı testi gerçekleştirilmemiştir.

## 8. Entegrasyon ve Versiyon Kontrolü

Frontend ve backend geliştirmeleri ayrı çalışma alanlarında yürütülmüştür. Birleştirme öncesinde integration-test branch'i kullanılarak değişiklikler ortak bir ortamda incelenmiştir.

Git üzerinden değişiklik kontrolleri, commit işlemleri ve GitHub senkronizasyonu gerçekleştirilmiştir.

## 9. Bilinen Sınırlamalar ve Kalan Kontroller

- Ödeme sistemi simülasyon tabanlıdır.
- npm audit sonucunda Sequelize ve uuid ile ilişkili iki orta seviyeli güvenlik uyarısı bulunmaktadır.
- Uyumluluk riski nedeniyle npm audit fix --force uygulanmamıştır.
- JSON istek boyutu sınırı yapılandırılmış ancak ayrıca test edilmemiştir.
- Riskli hava koşullarında uyarı üretiminin pozitif senaryosu ayrıca doğrulanmamıştır.
- Son frontend değişiklikleri ve nihai birleşik sürüm için son entegrasyon ve build kontrolü gerekmektedir.
- Testler ağırlıklı olarak manuel API, arayüz ve veritabanı kontrollerinden oluşmaktadır.
- Kapsamlı otomatik test paketi ve penetrasyon testi gerçekleştirilmemiştir.

## 10. Sonuç

Gerçekleştirilen testlerde uygulamanın incelenen temel işlevlerinin, veri bütünlüğü mekanizmalarının ve güvenlik kontrollerinin beklenen şekilde çalıştığı görülmüştür.

Tespit edilen sınırlamalar belgelenmiş olup nihai sürümün birleştirilmesinden önce kalan entegrasyon kontrollerinin tamamlanması planlanmaktadır.