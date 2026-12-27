# Zir o Zebar · زیر و زبر

**Paste Persian text and see its vowels.** Everything runs in your browser: no server, no account, and your text is never sent anywhere.

![Typing in the page: the vowels appear, کند is read konad and then kond, and a tap corrects کرم from kerem to kerm](docs/demo.gif)

[Try it](https://mallahyari.github.io/zir-o-zebar/#en) · [Install the fonts](#install-the-fonts) · [فارسی](README.fa.md)

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-ffc629?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/mehdiyari)

![The page: a Persian story with red vowel marks and Latin letters under each word](docs/preview.png)

Persian is written without most of its vowels: «کرم» can be *kerm* (worm), *kerem* (cream) or *karam* (generosity). *Zir* and *zebar* are the names of two vowel marks, and "zir o zebar" also means "upside down".

## What it does
- Puts vowel marks on the letters, Latin letters under the words, or both.
- Finds the **ezafe**, the unwritten *-e* that joins words: «کتاب خوب» is *ketāb-e khub*.
- Puts dots under words it is less sure of. Tap any word to choose another reading.
- Follows you: if you type a vowel yourself («کِرم»), it uses that reading.
- Copies the text with its vowels, or in Latin letters.

## What it is good for
**With the page**
- **A child learning Persian outside Iran:** Paste a story and let them read it with its vowels.
- **Someone new to Persian:** The Latin letters under each word show how to say it.
- **A teacher making a worksheet:** Press Copy with vowels and paste the text into Word or anywhere else.
- **A speaker or narrator:** Check the tricky words and the ezafes before recording.
- **Someone who speaks Persian but can't read the script:** Copy Latin turns a message or song lyrics into Latin letters.

**With the font**
- **A story or language-learning site:** The font draws the vowels itself, so nobody has to add them text by text.
- **Text that must stay plain:** The vowels are only drawn. Searching and copying still give the text without marks.
- **Writing for a beginner:** In apps that support it, the vowels appear as you type, with no internet needed.

About accuracy: for a schoolbook, or anything that will be printed, someone should read the text through first. We have not tested poetry or classical texts.

## Install the fonts
| Font | Shows | |
|---|---|---|
| **Zir o Zebar** | vowels on the letters | [Download, 8 MB](docs/fonts/ZirOZebar-Regular.ttf) |
| **Zir o Zebar Latin** | Latin letters under each word | [Download, 17 MB](docs/fonts/ZirOZebarLatin-Regular.ttf) |

![The same sentences in both fonts](docs/fonts.png)

- **Windows:** Right-click the file and choose Install.
- **Mac:** Double-click the file and press Install.
- **Ubuntu:**
  ```bash
  mkdir -p ~/.local/share/fonts
  cp ZirOZebar*.ttf ~/.local/share/fonts/
  fc-cache -f
  ```

- After installing, close and reopen your app, then choose Zir o Zebar or Zir o Zebar Latin.
- Give the Latin font wide line spacing, about 2.5.
- The fonts have been tested in browsers, but not yet in Word or LibreOffice. If Word shows no vowels, turn on Use Contextual Alternates under Font, Advanced.
- They don't work in Google Docs, which doesn't accept your own fonts.
- A font sees only the word next door. It shows fewer vowels inside Safari's text boxes, and where a line breaks between two words.

On a web page, use the smaller file `docs/fonts/rules.woff2` (1.4 MB):
```css
@font-face { font-family: "Zir o Zebar"; src: url(rules.woff2) format("woff2"); }
```

## How it works
Zir o Zebar comes in two forms: a [page](https://mallahyari.github.io/zir-o-zebar/#en), where the networks run live, and a font, whose rules the networks wrote in advance and which works without them.

**1. Learning from examples.** About 775,000 Persian sentences whose pronunciation was already marked. A much larger model of ours had marked about 313,000 of them, so the small networks learned partly from the big one (distillation).

**2. The first network picks the reading.** For a word such as «کند» it looks at up to six words on each side, passes them through a hidden layer of 32 neurons (tanh), and uses those to score every reading the word can have (*konad*, *kond*, *kand*). About 2.2 million weights, trained on about 690,000 examples.

**3. The second network finds the ezafe.** One question for every word: is there an ezafe here? About 2.1 million weights, trained on about 4.6 million examples.

Both were trained on a laptop's processor in a few minutes. On the page they run as they are, in `docs/engine.js`. A list of about 21,000 words holds the possible readings; words that aren't in it are read from their endings, which were learned from the list too.

![The reading network choosing between konad, kond and kand: words on the left, 32 hidden neurons, answers on the right](docs/networks.png)

| | Reading network | Ezafe network |
|---|---|---|
| Question | Which reading fits? | Is there an ezafe? |
| Words it looks at | 6 before, 6 after | 2 before, 3 after |
| Hidden neurons | 32 | 32 |
| Possible answers | 4,374 readings of 1,994 words | yes or no |
| Weights | 2,241,494 | 2,097,185 |
| Size, 8 bits a weight | 2.2 MB | 2.1 MB |
| Training examples | 686,192 | 4,627,425 |
| Training time, laptop processor | 1 min 20 s | 2 min 35 s |
| Right on examples it had not seen | 94.6% | 96.9% |

The page draws both networks live, with their real numbers, and shows their training curves.

**4. From the networks into a font.** A font can't do a network's arithmetic; it can only follow fixed rules. So the networks read all the training sentences, and wherever they were steadily sure about a word beside a certain neighbour (mostly 90% or more), that became an OpenType rule:

| The font sees | It draws |
|---|---|
| «بازی» before «کند» | کُنَد |
| «کتاب» before «خوب» | کتابِ |
| no rule that fits | the word without marks |

That makes about 70,000 rules. You can see the font at work in the "How Zir o Zebar works" part of the page. It sees only the word next door, so it finds 68% of the ezafes where the page finds 87%.

## How often it is right
On 6,219 everyday sentences that were not used for training:

| | |
|---|---|
| Words read right | 96% |
| Ezafes found | 87% |
| Shown ezafes that are right | 93% |
| Only words with several readings, with rare readings as common as usual ones | 77% |

Most of the reference answers were made by another language model, and one setting was chosen on these sentences, so take the numbers as a good estimate.

## Known limits
- «کرم» and words like it still go wrong when the clue is in another sentence.
- Sometimes there is an ezafe too many, as in «میای خونه».
- Some names and foreign words stay bare.

## Use it in your own page
```js
import {makeReader, vowelled, latin} from "./engine.js";
const [words, net, endings] = await Promise.all(["words", "net", "endings"].map(n => fetch(n + ".json").then(r => r.json())));
const reader = makeReader(words, net, endings);
const line = reader.read("کتاب خوب را خواندم");
line.map(t => t.space || t.other || vowelled(t)).join("");
```
Test: `node test/test.mjs`. Local page: `python3 -m http.server -d docs`.

Found a mistake? Fix it on the page, press **Copy my changes**, and paste the list in an issue.

## Support
Zir o Zebar is free. If it helps you or your students, you can [buy me a coffee](https://buymeacoffee.com/mehdiyari).

## Licence
Code: MIT. Fonts: SIL OFL 1.1. See [THIRD_PARTY.md](THIRD_PARTY.md). By the maker of [Ghalatyab](https://github.com/mallahyari/ghalatyab).
