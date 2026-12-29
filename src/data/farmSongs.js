/* ====================================================================
   FARM SONGS — public-domain country tunes as note tables
   --------------------------------------------------------------------
   scripts/farm-quiz-assets.mjs bakes them into the 8-bit clips of the
   Farm Edition's own quiz (public/farm/*.wav; see data/farmQuiz.js).
   German and English singers grow up with different songs, so each language
   has its own five, and Vivaldi's Spring belongs to both.

   The notation is that of data/carols.js. A song in 2/4 is written in
   eighths (`meter: 4`). Words and tunes are older than 1900, their authors
   dead for more than seventy years; every melody was compared note by note
   with two printed ones, which are named above it.
   ==================================================================== */

export const FARM_SONGS = {
  // "Es klappert die Mühle am rauschenden Bach": tune known since about 1770, words by Ernst Anschütz (1780-1861).
  // Liederprojekt (Carus/Reclam 2010), sheet 29201; lieder-archiv.de, sheet 300725. Printed in F.
  muehle: {
    meter: 6,
    beat: 0.155,
    tune: `D4 | D4 G4 G4 G4 A4 B4 | B4 A4 A4 A4:2 D5 | B4 - - -:2 D4 | D4 G4 G4 G4 A4 B4 | B4 A4 A4 A4:2 D5 |
           B4 - - -:2 G4:.5 B4:.5 | D5:1.5 D5:.5 D5 D5 E5 D5 | D5 C5 C5 C5:2 C5 | B4:1.5 B4:.5 B4 D5 C5 B4 |
           B4 A4 A4 A4:2 D5 | B4 - B4 A4 - A4 | G4:5`,
    chords: "G G D G G D G G Am/D G D G/D G",
  },
  // "Fuchs, du hast die Gans gestohlen": folk tune, words by Ernst Anschütz (Leipzig 1824).
  // Liederprojekt (Carus 2011), sheet 30310; the score in the German Wikipedia.
  // (Begins like the ducklings below: a trap for whoever buzzes too early.)
  fuchs: {
    meter: 4,
    beat: 0.215,
    tune: `D4 E4 F#4 G4 | A4 A4 A4 A4 | B4 G4 D5 B4 | A4:2 -:2 | B4 G4 D5 B4 | A4:2 -:2 | A4 G4 G4 G4 | G4 F#4 F#4 F#4 |
           F#4 E4 F#4 E4 | D4 F#4 A4:2 | A4 G4 G4 G4 | G4 F#4 F#4 F#4 | F#4 E4 F#4 E4 | D4:2`,
    chords: "D D G D G D A D A D A D A D",
  },
  // "Im Märzen der Bauer": folk song from Moravia, in print since 1884.
  // Liederprojekt (Carus/Reclam), sheet 29197; the score in the German Wikipedia. Printed in F.
  maerzen: {
    meter: 3,
    beat: 0.29,
    tune: `D4 | G4 G4 B4 | A4 A4 C5 | F#4 F#4 A4 | G4:2 D4 | G4 G4 B4 | A4 A4 C5 | F#4 F#4 A4 | G4:2 D5 |
           A4 A4 D5 | B4 B4 D5 | C5 C5 D5 | B4:2 D4 | G4 G4 B4 | A4 A4 C5 | F#4 F#4 A4 | G4:2`,
    chords: "G G Am D G G Am D G D G Am/D G G Am D G",
  },
  // Antonio Vivaldi (1678-1741), The Four Seasons: Spring, first movement (op. 8 no. 1, 1725), bars 4 to 10.
  // Mutopia Project, piece 301 (after the facsimile of the first print); flutetunes.com, tune 250. In E there, in C here.
  spring: {
    meter: 4,
    beat: 0.47,
    tune: `C5:.5 | E5:.5 E5:.5 E5:.5 D5:.25 C5:.25 G5:1.5 G5:.25 F5:.25 | E5:.5 E5:.5 E5:.5 D5:.25 C5:.25 G5:1.5 G5:.25 F5:.25 |
           E5:.5 F5:.25 G5:.25 F5:.5 E5:.5 D5 -:.5 C5:.5 | G5:.5 F5:.25 E5:.25 F5:.5 G5:.5 A5:.5 G5 C5:.5 |
           G5:.5 F5:.25 E5:.25 F5:.5 G5:.5 A5:.5 G5 C5:.5 | A5:.5 G5 F5:.5 E5:.5 D5:.25 C5:.25 D5 | C5:2`,
    chords: "C C C C/G C/C/F/C C/C/F/C F/C/C/G C",
  },
  // "Auf de schwäb'sche Eisebahne": folk song from about 1853, in the students' songbooks since 1888.
  // The scores in the German Wikipedia and in the Liederbuch of Wikibooks. (A farmer ties his billy goat to the train.)
  eisenbahn: {
    meter: 4,
    beat: 0.19,
    tune: `G4:1.5 G4:.5 G4 G4 | G4 G4 C5 C5 | A4:1.5 A4:.5 A4 A4 | A4 A4 D5 D5 | E5:1.5 D5:.5 E5 D5 | D5 C5 G4:2 |
           G4 G4 A4 B4 | C5 C5 C5:2 | G4 G4 G4 G4 | G4 G4 C5:2 | A4 A4 A4 A4 | A4 A4 D5:2 | E5:1.5 D5:.5 E5 D5 |
           D5 C5 G4:2 | G4 G4 A4 B4 | C5 C5 C5:2`,
    chords: "C C F Dm C/G G/C G C C C F Dm C/G G/C G C",
  },
  // "Alle meine Entchen": tune from the 18th century, words quoted by Wilhelm Raabe in 1859.
  // The score in the German Wikipedia; lieder-archiv.de, sheet 100055.
  entchen: {
    meter: 4,
    beat: 0.215,
    tune: `D4 E4 F#4 G4 | A4:2 A4:2 | B4 B4 B4 B4 | A4:4 | B4 B4 B4 B4 | A4:4 | G4 G4 G4 G4 | F#4:2 F#4:2 |
           E4 E4 E4 E4 | D4:4`,
    chords: "D D G D G D A D A D",
  },

  // "The Farmer in the Dell": in print since W. W. Newell, Games and Songs of American Children (1883), no. 64.
  // The versions of the Digital Tradition and of R. L. Walker's collection. (Also sung as "A-Hunting We Will Go".)
  farmer: {
    meter: 6,
    beat: 0.165,
    tune: `D4 | G4:2 G4 G4:2 G4 | G4:5 A4 | B4:2 B4 B4:2 B4 | B4:5 - | D5:3 D5:2 E5 | D5:2 B4 G4:2 A4 |
           B4:2 B4 A4:2 A4 | G4:5`,
    chords: "G G G G G G G G/D G",
  },
  // "Pop Goes the Weasel": sheet music since 1853. The score in the English Wikipedia; flutetunes.com. In C there.
  weasel: {
    meter: 6,
    beat: 0.165,
    tune: `G4:2 G4 A4:2 A4 | B4 D5 B4 G4:2 D4 | G4:2 G4 A4:2 A4 | B4:3 G4:2 D4 | G4:2 G4 A4:2 A4 | B4 D5 B4 G4:3 |
           E5:3 A4:2 C5 | B4:3 G4:3`,
    chords: "G/D G G/D G G/D G C/D G",
  },
  // "Three Blind Mice": a round since Ravenscroft's Deuteromelia (1609), in this form in Walter Crane's
  // The Baby's Opera (1877); flutetunes.com, tune 183.
  mice: {
    meter: 6,
    beat: 0.145,
    tune: `F#4:3 E4:3 | D4:6 | F#4:3 E4:3 | D4:6 | A4:3 G4:2 G4 | F#4:6 | A4:3 G4:2 G4 | F#4:5 A4 |
           D5:2 D5 C#5 B4 C#5 | D5:2 A4 A4:2 A4 | D5 D5 D5 C#5 B4 C#5 | D5:2 A4 A4:2 A4 | D5:2 D5 C#5 B4 C#5 |
           D5 A4 A4 A4:2 G4 | F#4:3 E4:3 | D4:6`,
    chords: "D/A D D/A D D/A D D/A D D/A D D/A D D/A D/A D/A D",
  },
  // "Home on the Range": words by Brewster Higley (1823-1911), printed in 1873; tune by Daniel E. Kelley (1843-1905).
  // John Lomax, Cowboy Songs (1910); flutetunes.com.
  range: {
    meter: 3,
    beat: 0.31,
    tune: `D4 | D4 G4 A4 | B4:2 G4:.5 F#4:.5 | E4 C5 C5 | C5:2 C5:.5 C5:.5 | D5:2 G4:.5 G4:.5 | G4 F#4 G4 | A4:3 |
           -:2 D4 | D4 G4 A4 | B4:2 G4:.5 F#4:.5 | E4 C5 C5 | C5:2 C5:.5 C5:.5 | B4:1.5 A4:.5 G4 | F#4 G4 A4 | G4:3`,
    chords: "G G G C Cm G A D D G G C Cm G D G",
  },
  // "Mary Had a Little Lamb": words by Sarah Josepha Hale (1788-1879), printed in 1830; tune "Merrily We Roll Along"
  // by E. P. Christy (1815-1862). flutetunes.com; the ABC versions at abcnotation.com.
  lamb: {
    meter: 4,
    beat: 0.48,
    tune: `E4:.75 D4:.25 C4:.5 D4:.5 E4:.5 E4:.5 E4 | D4:.5 D4:.5 D4 E4:.5 G4:.5 G4 |
           E4:.75 D4:.25 C4:.5 D4:.5 E4:.5 E4:.5 E4:.5 E4:.5 | D4:.5 D4:.5 E4:.5 D4:.5 C4:2`,
    chords: "C G/C C G/C",
  },
};
