const sequelize = require('./common/database');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

require('./common/models/associations');

const User = require('./common/models/User');
const Category = require('./common/models/Category');
const Location = require('./common/models/Location');
const Event = require('./common/models/Event');
const Ticket = require('./common/models/Ticket');

// Melike'nin kategori kayıtları
const categories = [
  [1, 'Konser'],
  [2, 'Teknoloji'],
  [3, 'Eğitim'],
  [4, 'Kültür ve Sanat'],
  [5, 'Sosyal Etkinlikler'],
  [6, 'Sağlık ve Yaşam'],
  [7, 'Atölye ve Workshop'],
  [8, 'Tiyatro'],
  [9, 'Sergi']
];

// Melike'nin mekân kayıtları
const locations = [
  [1, 'Ankara Test Etkinlik Merkezi', 'Ankara',
    'Test Mahallesi, Ankara (Demo Adres)', 500, 39.93340, 32.85970],

  [2, 'Sivas Kültür Merkezi', 'Sivas',
    'Cumhuriyet Üniversitesi Kampüsü', 200, 39.70830, 37.02100],

  [3, 'Muhsin Yazıcıoğlu Kültür Merkezi', 'Sivas',
    'Kadı Burhanettin Mahallesi, 58080 Sivas Merkez', 740, null, null],

  [4, 'Akdeniz Seramik Atölyesi', 'Antalya',
    'Muratpaşa, Antalya', 25, null, null],

  [5, 'Sahne İstanbul', 'İstanbul',
    'Kadıköy, İstanbul', 120, null, null],

  [6, 'Bursa Modern Sanat Galerisi', 'Bursa',
    'Nilüfer, Bursa', 100, null, null]
];

// Melike'nin etkinlik kayıtları
const events = [
  [1, 'Ankara Müzik Festivali',
    'Etkinlix uygulamasının kayıt ve bilet sistemini test etmek için oluşturulan örnek konser etkinliği.',
    '2027-02-20', '19:00', '22:00', 300, 'ACTIVE', 1, 1, false],

  [4, 'Yorum Sistemi Test Etkinliği',
    'Etkinlik değerlendirme ve yorum sistemi test etkinliği.',
    '2026-12-19', '18:53', '18:54', 20, 'ACTIVE', 2, 2, false],

  [5, 'Açık Hava Konseri',
    'Açık havada güzel, keyifli bir konser sizleri bekliyor.',
    '2026-12-27', '15:00', '17:00', 500, 'ACTIVE', 1, 1, true],

  [9, 'admin iade testi',
    'Etkinlik iptali ve ödeme iadesi test etkinliği.',
    '2027-05-15', '14:00', '18:00', 10, 'CANCELLED', 1, 2, false],

  [10, 'Yapay Zeka ve Teknoloji Zirvesi',
    'Yapay zeka ve güncel teknoloji konularının ele alındığı bir etkinlik.',
    '2027-05-20', '14:00', '16:00', 30, 'ACTIVE', 2, 2, false],

  [3, 'Boncuk Yapma Workshopu',
    'Boncuklarla kendi aksesuar tasarımınızı oluşturabileceğiniz bir atölye.',
    '2027-03-15', '13:00', '18:00', 100, 'ACTIVE', 7, 2, false],

  [15, 'Seramik ve Çömlek Atölyesi',
    'Seramik ve çömlek sanatının yaratıcı dünyasını keşfetmeye hazır mısınız? Bu atölyede temel şekillendirme tekniklerini öğrenerek kendi seramik tasarımınızı oluşturabilirsiniz.',
    '2027-01-01', '13:00', '16:00', 25, 'ACTIVE', 7, 4, false],

  [16, 'Bir Delinin Hatıra Defteri',
    "Nikolay Gogol'un unutulmaz eserinden uyarlanan Bir Delinin Hatıra Defteri, izleyicileri insan psikolojisinin derinliklerine uzanan etkileyici bir yolculuğa davet ediyor.",
    '2027-02-04', '20:00', '22:00', 120, 'ACTIVE', 8, 5, false],

  [17, 'Renklerin İzinde: Modern Sanat Sergisi',
    'Renklerin İzinde: Modern Sanat Sergisi, çağdaş sanatın farklı yorumlarını bir araya getirerek ziyaretçilere benzersiz bir görsel deneyim sunuyor.',
    '2027-02-03', '20:00', '23:00', 100, 'ACTIVE', 9, 6, false],

  [18, 'Güne Enerji Kat: Yoga ve Meditasyon Atölyesi',
    "Günlük hayatın yoğunluğuna kısa bir mola vermeye ne dersiniz? Yoga ve Meditasyon Atölyesi'nde temel yoga hareketleri, nefes egzersizleri ve rehberli meditasyon uygulamalarıyla bedeninizi ve zihninizi dinlendirme fırsatı bulacaksınız.",
    '2027-01-05', '09:00', '12:00', 10, 'ACTIVE', 6, 5, false]
];

// Melike'nin bilet kayıtları
const tickets = [
  [4, 'Standart', 100, 15],
  [3, 'Standart Test', 100, 20],
  [9, 'Standart test', 100, 10],
  [1, 'Standart', 250, 300],
  [10, 'Standart', 100, 30],
  [15, 'Standart', 350, 25],
  [16, 'Standart', 280, 120],
  [17, 'Standart', 500, 100],
  [5, 'Standart', 800, 400],
  [5, 'VIP', 1500, 100],
  [18, 'Standart', 1500, 10]
];

async function seedDatabase() {
  const accounts = [];

  try {
    await sequelize.authenticate();

    await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        'SELECT pg_advisory_xact_lock(71624051)',
        { transaction }
      );

      const categoryMap = new Map();
      const locationMap = new Map();
      let admin;

      // Demo kullanıcıları oluştur
      for (const role of ['ADMIN', 'PARTICIPANT']) {
        const email = `demo.${role.toLowerCase()}@example.com`;
        const password = crypto.randomBytes(12).toString('hex') + 'Aa1!';

        const [user, created] = await User.findOrCreate({
          where: { email },
          defaults: {
            name: 'Demo',
            surname: role === 'ADMIN' ? 'Yonetici' : 'Katilimci',
            password: await bcrypt.hash(password, 12),
            role
          },
          transaction
        });

        if (user.role !== role) {
          throw new Error('Demo hesap rolü uyumsuz: ' + email);
        }

        if (created) {
          accounts.push({ email, password });
        }

        if (role === 'ADMIN') {
          admin = user;
        }
      }

      // Kategorileri oluştur
      for (const [oldId, name] of categories) {
        const [category] = await Category.findOrCreate({
          where: { name },
          transaction
        });

        categoryMap.set(oldId, category.category_id);
      }

      // Mekânları oluştur
      for (const [
        oldId, name, city, address, capacity, latitude, longitude
      ] of locations) {
        const [location] = await Location.findOrCreate({
          where: { name, city, address },
          defaults: {
            capacity,
            latitude,
            longitude
          },
          transaction
        });

        locationMap.set(oldId, location.location_id);
      }

      // Etkinlikleri ve biletleri oluştur
      for (const [
        oldId, title, description, event_date,
        start_time, end_time, capacity, status,
        oldCategoryId, oldLocationId, is_outdoor
      ] of events) {

        const category_id = categoryMap.get(oldCategoryId);
        const location_id = locationMap.get(oldLocationId);

        if (!category_id || !location_id) {
          throw new Error('Etkinlik ilişkileri eksik: ' + title);
        }

        const [event, created] = await Event.findOrCreate({
          where: {
            title,
            organizer_id: admin.user_id
          },
          defaults: {
            description,
            event_date,
            start_time,
            end_time,
            capacity,
            status,
            is_outdoor,
            category_id,
            location_id
          },
          transaction
        });

        // Mevcut etkinlikleri ve bilet stoklarını değiştirme
        if (!created) {
          console.log('Zaten mevcut:', title);
          continue;
        }

        for (const [
          eventId, ticket_type, price, total_quantity
        ] of tickets) {

          if (eventId !== oldId) continue;

          await Ticket.create({
            event_id: event.event_id,
            ticket_type,
            price,
            total_quantity,
            available_quantity: total_quantity
          }, { transaction });
        }

        console.log('Etkinlik hazır:', title);
      }
    });

    console.log('Örnek veri yükleme başarılı!');

    if (accounts.length) {
      console.log('Yeni oluşturulan demo hesapları:');
      console.table(accounts);
    }

  } catch (error) {
    console.error('Seed hatası:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedDatabase();