# Maaş Günü

![CI](https://github.com/sayhakilic61/maas-gunu/actions/workflows/ci.yml/badge.svg)
![Lisans](https://img.shields.io/badge/Lisans-T%C3%BCm%20Haklar%C4%B1%20Sakl%C4%B1-8A2BE2)

Müşteriler söz verdiği gün ödemez. Ayın 15'inde maaşlar çıkacakken kasada para olacak mı? Bu araç müşterilerinin **geçmişte kaç gün geciktiğine** bakar, maaş günü paranın yetme ihtimalini hesaplar ve ne yaparsan düzeleceğini söyler: hangi ödemeyi kaç gün erteleyeceğini, önce kimi arayacağını, kasada ne kadar eksik olduğunu.

**Dene:** https://sayhakilic61.github.io/maas-gunu/

> **EN:** Will there be enough cash on payday? For small businesses whose customers pay late. It turns each customer's past delays into the probability that every bill can be paid on its day, finds the fewest and shortest postponements that reach your target, names the customer worth calling first, and shows what happens if all customers have a bad month together. Runs in the browser, works offline, no dependencies, nothing leaves the device.

![Maaş günü paranın yetme ihtimali ve günlük kasa grafiği](docs/ekran.png)

## Ne çözer?

| Dert | Araçta |
|---|---|
| Excel'deki nakit akışı herkesin gününde ödediğini varsayar | Her müşteri kendi gecikme geçmişiyle hesaba girer |
| "Sıkışırız" deniyor, ne kadar sıkışılacağı bilinmiyor | Her ödeme için ayrı ihtimal, kasanın gün gün seyri |
| Hangi ödemeyi ertelemeli? | En az sayıda ödemeyi, en kısa süreyle erteleyen liste |
| Kimi aramalı? | Zamanında ödese ihtimali en çok artıracak müşteri |
| Ya hepsi birden gecikirse? | Bağımsız ve birlikte gecikme ayrı ayrı yazılır |

## Nasıl hesaplar?

- Her müşterinin geçmiş gecikmeleri eşit ihtimalli sayılır. 20.000 ihtimale kadar **hepsi tek tek** hesaplanır; daha çoksa 10.000 tohumlu senaryo denenir ve hata payı yazılır.
- Erteleme ve ek para önerisi aynı senaryolar üzerinde sınanır. "Ertelemek yetmiyor" diyorsa bütün ertelemeleri sonuna kadar kullanmış ve yine de olmamıştır.
- Vadesi geçmiş alacakta artık mümkün olmayan gecikmeler sayılmaz.
- Hafta sonuna düşen tahsilat istenirse pazartesi sayılır. Resmî tatiller hesaba katılmaz.
- **Testler:** ihtimal, 400 rastgele işletmede motordan bağımsız yazılmış düz bir hesapla birebir aynı çıkar. Önerilen ertelemenin bir gün kısası ve önerilen ek paranın bir kuruş eksiği hedefi tutturmaz.

## Sınırlar

- **Mali müşavir, avukat ya da yatırım danışmanı yerine geçmez.** Ücret, vergi ve SGK primini geciktirmenin yasal sonuçları vardır.
- Geçmişin tekrarlanacağını varsayar. Üç eski ödemeyle çıkan ihtimal kabadır.
- Gerçek, "bağımsız" ile "hep birlikte" gecikme arasında bir yerdedir; araç ikisini de yazar, hangisine yakın olduğunu bilmez.
- Kısmi ödeme, çek, faiz, kur farkı ve resmî tatil yoktur. Listeye yazmadığın masraf görünmez.
- En çok 60 alacak, 60 ödeme, 150 gün ilerisi. Liste yalnızca bu tarayıcıda durur: "Listemi kopyala" ile yedek al.

## Güvenlik

Ağ bağlantısı CSP ile kapalıdır (`connect-src 'none'`). Metinler `textContent` ile basılır; Excel'e kopyalanan hücreler formül olarak çalışmaz. Örnekteki işletme ve rakamlar uydurmadır.

## Çalıştırma

`index.html` dosyasını aç. Testler: `node --test tests/*.test.js` (Node.js 20+).

## Lisans

**Tüm Hakları Saklıdır.** Kod yalnızca görüntüleme ve inceleme içindir; yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz veya başka projelerde kullanılamaz. Ayrıntılar ve FSEK uyarısı: [LICENSE](LICENSE). Canlı sayfayı kullanmak serbesttir.
