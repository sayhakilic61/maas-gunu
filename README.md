# Maaş Günü

![CI](https://github.com/sayhakilic61/maas-gunu/actions/workflows/ci.yml/badge.svg)
![Lisans](https://img.shields.io/badge/Lisans-T%C3%BCm%20Haklar%C4%B1%20Sakl%C4%B1-8A2BE2)

Müşteriler söz verdiği gün ödemez. Ayın 15'inde maaşlar çıkacakken kasada para olacak mı? Bu araç müşterilerinin **geçmişte kaç gün geciktiğine** bakar, maaş günü paranın yetme ihtimalini hesaplar ve ne yaparsan düzeleceğini söyler: hangi ödemeyi kaç gün erteleyeceğini, önce kimi arayacağını, kasada ne kadar eksik olduğunu.

**Dene:** https://sayhakilic61.github.io/maas-gunu/

🌍 **[Read this page in English](#english)**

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

---

## English

**Payday**

Customers do not pay on the day they promise. Salaries are due on the 15th: will the money be there? This tool looks at **how many days late each customer paid before**, works out the odds for payday, and says what would fix it: which bill to postpone and for how long, whom to call first, how much is missing. The page itself is in Turkish and counts in Turkish lira.

### What it solves

| Problem | In the tool |
|---|---|
| A cash-flow sheet assumes that everybody pays on time | Every customer comes with their own history of delays |
| "It will be tight", but how tight? | Odds for every single bill, and the cash day by day |
| Which bill can wait? | The fewest bills, postponed for the shortest time |
| Whom to call? | The customer whose punctual payment helps most |
| What if all are late at once? | Independent and joint delays are shown side by side |

### How it works

- Each past delay of a customer is equally likely. Up to 20,000 combinations are **all** calculated; beyond that it samples 10,000 seeded scenarios and states the margin of error.
- "Postponing is not enough" means that it used every postponement to the full, and it still failed.
- For an overdue invoice, delays that are no longer possible are left out.
- **Tests:** on 400 random businesses the odds equal those of a separate, plainly written calculation. One day less of postponement, or one kuruş less of extra cash, misses the target.

### Limits

- **It does not replace an accountant, a lawyer or a financial adviser.** Paying wages, tax or social security late has legal consequences.
- It assumes that the past repeats itself. Odds from three old payments are rough.
- Reality lies somewhere between "independent" and "all together"; the tool shows both and cannot tell which is closer.
- No part payments, cheques, interest, exchange rates or public holidays. At most 60 incoming and 60 outgoing items, 150 days ahead.

### Privacy and running it

Network access is switched off by CSP and the list stays in your browser. The sample business is invented. Open `index.html`; run the tests with `node --test tests/*.test.js` (Node.js 20+).

### Licence

**All rights reserved.** The code is here to be read and reviewed. It may not be copied, changed, distributed or used in other projects without written permission; see [LICENSE](LICENSE). Anyone may use the live page for free.
