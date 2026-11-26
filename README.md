# Fair Copy

A SillyTavern extension that tightens the prose of each new character reply.

When a reply arrives, Fair Copy has the model line-edit it: needless words and adverbs cut, repetition trimmed, stale
phrases said plainly. What happens and what is said stay the same, and so do the tense and the voice.

## Install

In SillyTavern, open Extensions, click Install Extension, paste this URL, and confirm:

```
https://github.com/elana-voss/SillyTavern-Extension-FairCopy
```

It needs SillyTavern 1.17.0 or newer.

## Setup

1. Make sure the built-in **Connection Manager** extension is on.
2. In Extensions, open **Fair Copy** and tick **Tighten the prose of each new reply**.
3. Optional: to have another model do the edits, pick its profile under **Connection profile for the edits**.
   The edits use that profile's preset: its reasoning effort, temperature and other sampling settings.

## Use

Chat as usual. Each new reply shows once it is edited; until then the stop button shows. Stopping shows the reply as
written. The original is not kept. Your own messages and the character's first message are never edited. If a reply is left as written, a
notice says why.

## Example

A reply with the faults of weak novel prose, and Fair Copy's edit of it by two models, GLM 5.3 and MiMo V2.6 Pro.

**User's message**

> *I push the tavern door open and step in out of the storm.*

**The reply as written** (273 words)

> The tavern door burst open with a loud bang, and a cold wind swept into the room like an icy hand. Mara's heart pounded in her chest like a war drum as she slowly turned around to look at you. Her emerald green eyes widened in shock and surprise, and a shiver ran down her spine. She couldn't help but feel a mix of fear and relief wash over her!
>
> "You came back," she whispered softly, her voice barely above a whisper.
>
> She quickly walked over to the table and nervously sat down on the old wooden chair, which creaked loudly under her weight. The fire crackled and popped in the fireplace, casting dancing shadows that danced across the walls of the dimly lit room. She felt that the air was thick with tension.
>
> "As you know, Captain, the king's soldiers burned our village to the ground three years ago, and my brother Tomas, who you also knew, was taken prisoner to the fortress at Greywater," she said sadly, tears welling up in her eyes. She was very sad.
>
> She reached into her cloak and slowly pulled out a small, crumpled piece of parchment. Her hands trembled violently as she carefully placed it on the table in front of you.
>
> "This map shows the secret tunnel under the fortress walls," she hissed angrily. "I stole it from the guard captain's office last night. If they find out, they will kill me!"
>
> Somehow, deep down inside, she knew that this was the moment that would change everything forever. She looked up at you with pleading eyes.
>
> "Will you help me save him?" she breathed.

**Edited by GLM 5.3, reasoning effort high** (168 words)

> <del>The tavern door burst open with a loud bang, and a cold</del> <ins>Cold</ins> wind swept <del>into the room like an icy hand. Mara's heart pounded in her chest like a war drum as she slowly turned around to look at you. Her emerald green eyes widened in shock and surprise, and a shiver ran down her spine. She couldn't help but feel a mix of fear and relief wash over her!</del> <ins>in from the storm. Mara turned. Fear and relief hit her all at once.</ins>
>
> "You came <del>back," she whispered softly, her</del> <ins>back." Her</ins> voice barely <del>above a whisper.</del> <ins>carried across the room.</ins>
>
> She <del>quickly walked over</del> <ins>hurried</ins> to the table and <del>nervously</del> sat down <del>on</del> <ins>in</ins> the old wooden chair, which creaked <del>loudly under her weight.</del> <ins>under her.</ins> The fire crackled <del>and popped</del> in the <del>fireplace, casting dancing shadows that danced across</del> <ins>hearth, its light moving on</ins> the walls of the <del>dimly lit room. She felt that the air was thick with tension.</del> <ins>dim room.</ins>
>
> <del>"As you know, Captain,</del> <ins>"Captain,</ins> the king's soldiers burned our village to the ground three years ago, and my brother <del>Tomas, who you also knew,</del> <ins>Tomas</ins> was taken prisoner to the fortress at <del>Greywater," she said sadly, tears welling up</del> <ins>Greywater." Tears welled</ins> in her eyes. <del>She was very sad.</del>
>
> She reached into her cloak and <del>slowly</del> pulled out a small, crumpled piece of parchment. Her hands trembled <del>violently</del> as she <del>carefully placed</del> <ins>set</ins> it on the table in front of you.
>
> "This map shows the secret tunnel under the fortress <del>walls," she hissed angrily. "I</del> <ins>walls. I</ins> stole it from the guard captain's office last night. If they find out, they will kill me!"
>
> <del>Somehow, deep down inside, she knew that</del> <ins>She looked up at you, pleading. She knew</ins> this was the moment that would change <del>everything forever. She looked up at you with pleading eyes.</del> <ins>everything.</ins>
>
> "Will you help me save him?" <del>she breathed.</del>

**Edited by MiMo V2.6 Pro, reasoning effort high (thinking)** (172 words)

> The tavern door <del>burst open with a loud bang, and a</del> <ins>banged open and</ins> cold wind swept into the <del>room like an icy hand. Mara's heart pounded in her chest like a war drum as she slowly turned around to look at you. Her emerald green eyes widened in shock and surprise, and a shiver ran down her spine. She couldn't help but feel a mix of fear and relief wash over her!</del> <del>"You came back," she whispered softly, her voice barely above a whisper.</del> <ins>room. Mara turned and looked at you, emerald eyes wide. Fear and relief hit her at once. 'You came back.' Her voice was barely there.</ins>
>
> She <del>quickly walked over</del> <ins>crossed</ins> to the table and <del>nervously sat down on</del> <ins>sat in</ins> the old wooden chair, which creaked <del>loudly</del> under her weight. The fire crackled and popped in the <del>fireplace, casting dancing shadows that danced</del> <ins>fireplace and threw shadows</ins> across the <del>walls of the dimly lit room. She felt that the air was thick with tension.</del> <ins>dim walls. The room felt tense.</ins>
>
> <del>"As you know, Captain, the</del> <ins>Tears welled in her eyes. 'The</ins> king's soldiers burned our village to the ground three years ago, and my brother <del>Tomas, who you also knew,</del> <ins>Tomas</ins> was taken prisoner to the fortress at <del>Greywater," she said sadly, tears welling up in her eyes. She was very sad.</del> <ins>Greywater.'</ins>
>
> She reached into her cloak and <del>slowly</del> pulled out a small, crumpled piece of parchment. Her hands <del>trembled violently as she carefully placed it on the table in front of you.</del> <del>"This</del> <ins>shook. She set it down before you. 'This</ins> map shows the secret tunnel under the fortress <del>walls," she hissed angrily. "I</del> <ins>walls. I</ins> stole it from the guard captain's office last night. If they find out, they will kill <del>me!"</del> <ins>me!'</ins>
>
> <del>Somehow, deep down inside, she knew that this</del> <ins>This</ins> was the moment that would change <del>everything forever.</del> <ins>everything.</ins> She looked up at <del>you with pleading eyes.</del> <del>"Will you</del> <ins>you, pleading. 'Will you</ins> help me save <del>him?" she breathed.</del> <ins>him?'</ins>

The two models differ in time: GLM 5.3 at high took 17 s, MiMo V2.6 Pro at high took 109 s.

## License

AGPL-3.0-or-later. You may use, change and share the extension, also commercially. If you share it, or a program that includes it, or offer such a program to others over a network, you must make its full source available under the same license. See LICENSE.
