// src/extension/page.ts
var NONE = { hideNewReplies: () => void 0, holdText: () => void 0, release: () => void 0 };
function pageOf(doc) {
  const chat = doc.getElementById("chat");
  if (!chat) return NONE;
  let hiding = false;
  let held = null;
  const hidden = /* @__PURE__ */ new Map();
  const hide = (el) => {
    if (hidden.has(el)) return;
    hidden.set(el, el.style.display);
    el.style.display = "none";
  };
  const block = (id) => chat.querySelector(`.mes[mesid="${id}"]`);
  const atEnd = (el, added) => {
    for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (n.matches(".mes") && !added.has(n)) return false;
    return true;
  };
  const isReply = (el) => el.matches(".mes") && el.getAttribute("is_user") !== "true" && el.getAttribute("is_system") !== "true";
  const observer = new MutationObserver((records) => {
    const generating = doc.body.dataset.generating !== void 0;
    if (hiding && generating) {
      const added = new Set(records.flatMap((r) => [...r.addedNodes]));
      for (const n of added) if (n instanceof HTMLElement && isReply(n) && atEnd(n, added)) hide(n);
    }
    if (held && generating) {
      const mes = block(held.id);
      const text = mes?.querySelector(".mes_text");
      if (text && text.innerHTML !== held.html) {
        held.latest = text.innerHTML;
        text.innerHTML = held.html;
      }
      const reasoning = mes?.querySelector(".mes_reasoning_details");
      if (reasoning) hide(reasoning);
    }
    observer.takeRecords();
  });
  const watch = () => observer.observe(chat, { childList: true, subtree: true, characterData: true });
  return {
    hideNewReplies() {
      hiding = true;
      watch();
    },
    holdText(messageId) {
      const mes = block(messageId);
      const text = mes?.querySelector(".mes_text");
      if (!text) return;
      held = { id: messageId, html: text.innerHTML, latest: null };
      watch();
    },
    release() {
      observer.disconnect();
      observer.takeRecords();
      if (held?.latest != null) {
        const text = block(held.id)?.querySelector(".mes_text");
        if (text) text.innerHTML = held.latest;
      }
      for (const [el, display] of hidden) el.style.display = display;
      hidden.clear();
      hiding = false;
      held = null;
    }
  };
}

// src/shared/models.ts
var REWRITER_MODEL = "deepseek/deepseek-v4-pro-0813";

// src/shared/errors.ts
var errorMessage = (e) => e instanceof Error ? e.message : String(e);

// src/core/product/json.ts
function jsonIn(answer) {
  const start2 = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start2 < 0 || end < start2) return { error: "no JSON object in the answer" };
  try {
    return { value: JSON.parse(answer.slice(start2, end + 1)) };
  } catch (e) {
    return { error: `the JSON cannot be parsed: ${e.message.slice(0, 80)}` };
  }
}

// src/core/product/json-schema.ts
var str = { type: "string" };
var object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false
});
var REWRITE_SCHEMA = {
  name: "rewrite",
  value: object({ reply: str }),
  strict: true
};

// src/core/product/prompt-v5.ts
var INTRO = "You are a professional fiction editor doing a line and copy edit of one roleplay reply, as a published novelist's editor would. Fix the prose wherever it is weak, from cutting a word to rewriting a sentence or a whole passage.";
var R22_REWRITE = " (a quoted span that holds nothing but such talk stays as it is, as no spoken line is emptied); the rest of the line stays word for word, and so does the narration around it.";
var FORMAT_REWRITE = [
  "Rewrite the reply as a whole: every weak passage edited, the rest left as it is; paragraphs may be broken (a blank line, written \\n\\n in the JSON string) or joined as the rules ask. Speech stays speech and narration stays narration: a passage keeps its quotation marks, and no spoken line is cut whole. The user's message is never edited.",
  'Answer with JSON only: {"reply": "<the whole reply, edited>"}. Return the reply unchanged where nothing is weak: {"reply": "<the reply as it is>"}.'
];
var userBlock = (user) => user.trim() ? ["The user's last message, which the reply answers (read it only; it is the stimulus of the reply's first reaction, S2, and narration that restates it may go, R15):", "<user>", user, "</user>", ""] : [];
function promptV5(text, user, p) {
  return [
    INTRO,
    ...p.before,
    "",
    "Edit the reply by each of these rules of the craft, each with its sources:",
    ...p.tasks.map((t) => `- ${t}`),
    ...p.owner ? ["", ...p.owner] : [],
    "",
    "Rules:",
    ...p.rules.map((r) => `- ${r}`),
    "",
    ...p.hints,
    ...p.format,
    "",
    ...userBlock(user),
    "The reply:",
    "<reply>",
    text,
    "</reply>"
  ].join("\n");
}

// src/core/product/prompt-v5-3.ts
var TASKS_V5_3 = [
  `S2 Stimulus before response (Swain): "If there is a Feeling, it must come first. If there is a Reflex, it must never come before a Feeling. If there is some Rational Action, it must always come last." Where a reaction is told before what causes it, or a deliberate act before the feeling or reflex it follows from, reorder the telling: "She flinched as the door slammed" becomes "The door slammed. She flinched." The user's last message is the stimulus of the reply's first reaction. "The Motivation is external and objective. The Reaction is internal and subjective": tell outside events plainly, reactions inside the character. A sentence that tangles two stimuli and two reactions is split into one motivation and one reaction at a time.`,
  `R1 Stale figures: "Never use a metaphor, simile or other figure of speech which you are used to seeing in print" (Orwell); "Clich\xE9d similes, metaphors, and images sound funny and stale" (King); clich\xE9s turn characters into cartoons (Browne & King); "Use figures of speech sparingly" (White). A stock image (for example "like a waterfall of silk", "a shiver ran down her spine", "cast long shadows"; each stands for its kind in any wording, O1) is told by what the reply already gives or recast in the viewpoint character's own terms, telling the same about its thing, never in the stock image's own word (not "she shivered" for a shiver, not "she whispered" for a whisper); where its sentence only tells what an action or line already shows, it is cut (R14); a long heavy simile, or several similes stacked on one thing in a sentence, is cut to the one that works. Accounting or legal metaphors for feelings (ledger, tally, audit, debit, dividend, verdict, "moral arithmetic") are said plainly. A character's own speech keeps its figures, but for a stock image or slop phrase (O1, R13); an original image stays.`,
  'R2 The short word: "Never use a long word where a short one will do" (Orwell); "Weed out fancy polysyllabic words" (Browne & King); "Avoid fancy words" (White). Simplify needless complexity, never the ideas (ProWritingAid readability); swap a run-of-the-mill or wordy phrase for the plain one ("has the ability to": "can").',
  `R3 Cut every word that can go: "If it is possible to cut a word out, always cut it out" (Orwell); "Omit needless words. A sentence should contain no unnecessary words"; "the expression the fact that should be revised out of every sentence in which it occurs" (Strunk 13); "2nd Draft = 1st Draft \u2013 10%" (King); "Kill your darlings" (King). Cut: verbal false limbs ("render inoperative", "give rise to"; Orwell) and hidden verbs ("made a decision": "decided"; "achieve", "undertake", and a noun in -tion, -ment, -edge, -ery or -ity that hides a verb); redundancies ("first began", "gathered together"); "in order to": "to"; "began to drift", "started to": "drifted"; "be" plus -ing where the plain verb serves; hedges and qualifiers ("Avoid the use of qualifiers", White; the writer's "favorite qualifiers that you kind of, like, use just a little too often" (Le Guin): rather, very, little, pretty; really, just, actually, sort of, kind of, somehow, a bit); "very" ("Use this word sparingly. Where emphasis is necessary, use words strong in themselves", Strunk), "so" and "certainly" as intensifiers, "factor", "feature", "character", "nature", "case", "along these lines", "one of the most", "he is a man who", "as to whether" (Strunk ch. V); filler (one of, thing, stuff, some-); wishy-washy could, might, maybe, believe where they add no doubt the scene needs; "finally", "almost" and "nearly" where they hedge nothing (Holder; an "almost" that tells a thing did not happen stays); and the reply's own most used words (ProWritingAid overused words). Sticky sentences, heavy with glue words (the, of, and, in, that), above all one over 8 words with more than 60 % glue, are said simply (drop detail that does not serve the sentence: shorten it, keeping what it tells), the reply under 40 % glue words overall (ProWritingAid). A passage that does not serve the reply is tightened: cut words, never what they tell. "Put statements in positive form. Make definite assertions" (Strunk 12): "not un-" (Orwell: "a not unblack dog") becomes the plain word; a doubt the scene needs stays.`,
  'R4 The active voice: "Never use the passive where you can use the active" (Orwell); "Use the active voice" (Strunk 11); "The active voice is almost invariably more direct and vivid" (Gardner); "Adverbs, like the passive voice, seem to have been created with the timid writer in mind" (King). "The doorbell was rung by the mailman": "The mailman rang the doorbell", reduced passives included, under a quarter of the sentences passive (ProWritingAid); an active verb over a "was" or "had" form: a "was" or "there was" whose sentence has an action that can be its verb is recast (Holder; "There was a knock at the door": "Someone knocked at the door"). The passive stays where the doer is unknown or beside the point (Le Guin: used with care, not banned).',
  `R5 Everyday words: "Never use a foreign phrase, a scientific word or a jargon word if you can think of an everyday English equivalent" (Orwell); "Avoid foreign languages" (White). Over-technical or pseudo-analytical diction ("assessing variables", "recalibrating", "optimal", "clinical precision") is said idiomatically (the candidates), except where it is a character's own voice (a robot's). Words the setting invents stay.`,
  `R6 "said": a tag verb should be "an almost purely mechanical device, more like a punctuation mark than a verb" (Browne & King); never a verb but "said" for dialogue (Leonard). "growled" or "snapped" to explain emotion mark the amateur (Browne & King), and a verb no one can speak with ("he grimaced") is no tag: use "said" or "asked", or an action beat already in the reply ("Use beats (little actions).", Browne & King). A tag verb that tells how a line is spoken goes or becomes "said" (O4); where the line does not show that manner itself, the line is reworded to show it, its meaning kept. Drop the tag where the speaker is clear (O3: the paragraph makes the speaker clear); "Make sure the reader knows who is speaking" (White), with a tag from the reply's own names; start a paragraph with the line and attribute "at the first natural break"; one way of naming a character for the whole scene (Browne & King). The name goes before the verb (Mira said).`,
  `R7 No adverb on "said": never an adverb to modify "said" (Leonard); the adverb on attribution "only in the rarest and most special of occasions" (King); "Kill -ly adverbs" on tags: dialogue that needs explaining is badly written, "the explanation really won't help" (Browne & King). Dialogue that carries the emotion needs no adverb.`,
  'R8 Few adverbs: "I believe the road to hell is paved with adverbs" (King); adjectives and adverbs "cause obesity in prose only when used lazily or overused" (Le Guin); "Somehow is a super-weasel" (Le Guin); "every time you find a verb-adverb, try to find the right verb instead" (Browne & King); "Write with nouns and verbs", "Do not construct awkward adverbs" (White). A weak verb plus adverb becomes a strong verb ("ran quickly": "sprinted", "looked angrily at": "glared at") or a short phrase that keeps the manner ("gracefully kneels": "sinks to one knee in one smooth motion"); stacked adjectives become the one strong one; "whispered harshly" is a contradiction to mend. Inside dialogue adverbs are cut far less: people speak in adverbs.',
  `R9 Exclamation points under control (Leonard); "Watch 'quotes', _italics_, and exclamation points!!!" (Browne & King). In narration a "!" goes where the sentence carries its force itself; speech keeps its shouts.`,
  'R10 Never "suddenly" or "all hell broke loose" (Leonard). Cut it and the leading words then, suddenly, so, soon, shortly, "a moment passed" where the event itself shows the change.',
  `R11 Description short and in service of the action (Leonard 8, 9): "Good description usually consists of a few well-chosen details that will stand for everything else"; "Over-description buries him or her in details"; "Description begins in the writer's imagination, but should finish in the reader's" (King). Keep the telling detail, tighten the rest.`,
  `R12 "Leave out the part readers skip" (Leonard), "thick paragraphs" of prose included. "Time (words spent) on character, scene, plot element, etc. roughly indicates importance to the reader"; "Use jump/cut - don't walk someone along every step"; "Avoid overblown details" (Browne & King). "Don't stop the story to give us a summary of character"; "Watch for the dialogue or interior monologue that is only there to feed information to the reader" (Browne & King); backstory in small doses (King); no lump of exposition. Crowding is "keeping the story full, always full of what's happening in it", leaping needs "white space around the word" (Le Guin): keep the telling detail and leap the rest. Tighten slow stretches of introspection, backstory and description (ProWritingAid pacing) and an opening on weather or atmosphere no one reacts to, keeping their facts: "If it's only to create atmosphere, and not a character's reaction to the weather, you don't want to go on too long" (Leonard).`,
  `R13 "If it sounds like writing, I rewrite it" (Leonard). Pretentious diction used to "dress up simple statements" (Orwell); "Write in a way that comes naturally", "Do not overwrite", "Do not overstate", "Do not affect a breezy manner" (in narration; a card's breezy voice stays), "Prefer the standard to the offbeat" (White); "use the first word that comes to your mind, if it is appropriate and colorful" (King); "avoid overly poetic figures of speech in the midst of action" (Browne & King). Purple prose (description for its own sake, thesaurus words like "pulchritudinous", one strong adjective over several weak ones; stage directions no one needs cut, the one thing that matters in the scene described, simpler words where meaning is lost; a lush style as such is no fault; an intimate scene's purple prose too, its events kept, The Novelry) and sentimentality (feeling claimed beyond what the scene earns; "Sentimentality, in all its forms, is the attempt to get some effect without providing due cause", Gardner) are said plainly; mannerism (style for its own sake: "Mannered writing is writing that continually distracts us from the fictional dream by stylistic tics" (Gardner)) goes. Frigidity, narration held at a distance from a feeling the scene plainly holds (rubric J6), is brought closer where no action or detail of the reply shows the feeling (R14): the feeling the reply implies told in the viewpoint's narration, no gesture or event added. Model-written tells said in this scene's own words: "seemed to hover": "hovered", "seem to <verb>" becomes the verb (Chakrabarty et al.; "seemed" stays where the viewpoint cannot know); "unspoken", "weight of", "sense of", "mix of", "air was thick", "hung in the air", "eyes darting", "in a <noun> of <noun> and"; "took a deep breath", "voice barely above a whisper", "couldn't help but", "found herself", "something akin to", "it was as if", "in a way that was almost", "a testament to"; stock words (nodded, gaze, testament; Antislop's measured list) and the candidates' forbidden words (embark, delve, realm, tapestry, beacon, uncharted, multifaceted, leverage, synergy, pivotal, groundbreaking, commendable, meticulous) and slop phrases (SloppySeconds: "a symphony of", "silence stretched between them", "pupils blown wide", "breath hitched", "ministrations", "orbs") where a plain word serves, in narration and in speech alike (O1). "not X; Y" and "not X but Y" universals, "not only ..., but also", rhetorical lists of three (a list of concrete facts stays), fragment ladders, vague almost-statements and unnamed truths ("the weight of what remains unspoken") become the plain statement the reply makes, nothing added and no ornament swapped for another (Record Crash, the candidates); a character described by a stock comparison to a kind of person ("the patience of someone who had", "the flat gaze of someone") is said plainly. Words outside the narrator's voice or era go.`,
  `R14 Show; resist the urge to explain: "Resist the Urge to Explain. R.U.E."; "Don't tell us about emotions - show them" (Browne & King); "Do not explain too much" (White); "The writer should especially avoid comment on what his characters are feeling" (Gardner); "obvious? see if you aren't explaining - and cut it!" (Browne & King). A clause that explains what an action or line already shows, or redundant exposition (Chakrabarty et al.), is trimmed to what it explains. A word that names a feeling ("was scared", "felt nervous") is cut where an action or detail already in the reply shows it and the feeling is 5 of 10 or stronger (ProWritingAid emotion tells); show only with what the reply states, never an invented gesture. An emotion below 5 of 10 "can and usually should be named" (Kill Zone); "the thought matters more than the body" (Friedman); stock body cues (sweaty palms, racing heart, twisting gut) piled on a feeling are thinned or said plainly. A jump from news to sobbing with no step between gets the step the scene implies, told as feeling (Kill Zone, Friedman): no gesture or event is added. Balance: "narrative summaries are a kind of rest"; "find the right balance of telling versus showing" (Browne & King): keep summary that bridges time or rests the pace. A narrated close that sums up the relationship, elevates the theme or forces a hook is cut to its concrete beat; the reply ends on its strongest concrete beat already there.`,
  `R15 Once is usually enough: "The repetition of an effect can be just as problematic"; "repetition can be words, effects, information, characterization" (Browne & King). Cut a point, effect or image made twice (a repeated beat is reworded instead, R16), an accidental echo of a word or phrase within a few sentences (ProWritingAid), a habitual word that runs through the reply until it tires the reader ("but" above all, a useful transition used sparingly; Holder), a character's name repeated where a pronoun keeps the referent clear, and narration that restates the user's message. But "repetition is the central means of achieving rhythm" (Le Guin): a repetition that builds rhythm or escalation, anaphora or a catchphrase, stays.`,
  'R16 Beats that pace, not fill: dialogue "surrounded by so many beats ... that its effect is lost" (Browne & King); "use fresh beats that characterize and help rhythm", not "repeating the same strong characterizing beat again and again". A stock or repeated beat (nod, smile, glance, sigh, shrug) is reworded with what the reply states or shortened, never dropped; an unneeded "waiting" after a line is shortened; a long speech or a long stretch of exposition is broken by a beat the reply already has, moved within its paragraph (The Blue Garret; the pacing articles). A blocky run of dialogue, then exposition, then narration may be eased by moving a beat or narration sentence within its paragraph (Record Crash). Floating dialogue, long talk with no setting, action or inner view (The Novelry), is anchored by a beat, setting or thought the reply already has, moved within its paragraph; none is added.',
  'R17 Break up long paragraphs: "lengthy unbroken chunks of written material are off-putting"; "Watch for speeches - bust them into pieces" (Browne & King); paragraphs are "maps of intent", "almost as important for how they look as for what they say" (King); "In dialogue, each speech, even if only a single word, is a paragraph by itself; that is, a new paragraph begins with each change of speaker" (Strunk 9). Paragraphs follow O3. A paragraph of over 120 words is broken by a blank line at a logical or semantic cut (a change of action or focus).',
  `R18 One point of view, steady psychic distance: "sudden and inexplicable shifts in psychic distance" look "amateur" (Gardner); "consider how intimate your reader and viewpoint should be"; "Establish POV fast" (Browne & King); choose a viewpoint and hold it, each with its own voice. A slip into another head, a jump between distant and close narration, a stray word above or below the narration's diction (a sentence whose start is "in ferocious conflict with the end of the sentence, which plunges to the colloquial" (Gardner)), or a line telling what the viewpoint character cannot know is reworded as what that character sees or guesses ("seemed", R13); no shift is added. A sentence whose filter word is cut (R24) keeps the viewpoint it had: what it tells is still the viewpoint character's perception.`,
  `R19 The vivid and continuous dream, interrupted "by some mistake or conscious ploy on the part of the artist" (Gardner): reword what jolts. "Place yourself in the background", "Do not inject opinion" (White): an authorial aside outside the narrator's voice is shortened or said in the narrator's voice. Narration that flatters the user's character without basis, or a sudden warmth the scene does not earn, is said plainly (CD40); no event goes, and a character's spoken praise stays. "Be clear", "Do not take shortcuts at the cost of clarity" (White). Two referents jammed into one slot ("your \u2014 her \u2014 hand") keep the right one.`,
  `R20 Sound and rhythm: prose is heard; read it aloud (Browne & King: "forced ... read it aloud and fix it"). No right sentence length: vary it, long complex sentences as well as short; published fiction averages 11 to 18 words a sentence, "write music" (Gary Provost, ProWritingAid). "Where variety is lacking, sentences all run to the same length, carry over and over the same old rhythms" (Gardner). "Avoid a succession of loose sentences": "a series soon becomes monotonous and tedious" (Strunk 14); the same sentence shapes repeated where a human would "give it a rest" (Record Crash); "flat? is it buried in lines of the same structure?" (Browne & King): vary how sentences open (not with an -ing clause, see R25) and untangle long subordinate clauses; several sentences opening with the same word ("She turned. She smiled. She said.") and pronoun-heavy stretches (4 to 15 % pronouns) are recast, unless the repetition builds rhythm or escalation (R15). Run-ons are split, a missing transition is added from the reply's own words (about one sentence in four links to the one before), choppy runs of short stopped sentences are joined with a conjunction ("Favor flowing sentences connected by conjunctions over short stopped ones"); a fragment for effect stays; in action "comma string sentences, reproducing the urgency of action", "if not overdone" (Browne & King). Short sentences and paragraphs speed action, long ones slow it; match speed to purpose: a decisive moment may be stretched, a long descriptive paragraph is a breather after action, and rhythm varies even in action (Jericho, Reedsy, MasterClass, Write Practice). "Express co-ordinate ideas in similar form" (Strunk 15); "Keep related words together" (Strunk 16); "Place the emphatic words of a sentence at the end" (Strunk 18). Accidental rhyme ("When the rig blew, everything went flying sky-high\u2014me too.", Gardner) and jarring alliteration go (ProWritingAid).`,
  `R21 Each character's own voice: "Are the 'voices' distinct?"; "Use word choice, cadence, grammar - not spelling"; "use more contractions"; "Use contractions, fragments, commas instead of periods, short words" (Browne & King); "You must tell the truth if your dialogue is to have the resonance and realism" (King); Steinbeck, quoted by Leonard, on knowing a man by how he talks. A stilted line may be reworded for rhythm and voice under the rules for spoken lines; what it says stays. People rarely say each other's names: a name of address repeated in a character's speech is cut where it adds no emphasis or feeling, the rest of the line kept (The Novelry).`,
  `R22 No "as you know" talk: characters never tell each other what both know (rubric R22); "You don't want your characters to speak more fully formed thoughts than they normally would, just so you can get in some information to your readers" (Browne & King, ch. 6 "How It Sounds"); no shoehorned information (Browne & King). The part of a spoken line in which one character tells another what both already know, only to inform the reader ("As you know, your father was king"), is cut inside the line, its quotation marks kept` + R22_REWRITE + " A line that tells the listener something new, or that both know but which the speaker says for a reason of the scene (a reminder, a threat, a plea), stays.",
  `R23 Specific, concrete detail: "a few concrete idiomatic details" (Browne & King); detail "gives us images that appeal to our senses\u2014preferably all of them, not just the visual sense" (Gardner); "Use definite, specific, concrete language" (Strunk & White); specific, concrete, pictorial nouns; meaningless words that "do not point to any discoverable object" (Orwell); "abstract or vague? rewrite it for specific" (Browne & King). A vague word (interesting, good, big, something, somehow) becomes the specific one the reply implies; where the reply names a sound, texture, smell or temperature it may carry the image in place of a sight-only phrase; only what the viewpoint character would notice. A sound, texture, smell or temperature of what the reply already holds may be added where the telling is sight-only, as it tells no event: never a new object, action or fact the user's character can respond to.`,
  `R24 No filter verbs: a character "hearing", "seeing", "watching" "pushes the reader out of the POV character's head" (a deep point of view essay on Gardner's psychic distance); "vividness urges that almost every occurrence of such phrases as 'she noticed' and 'she saw' be suppressed in favor of direct presentation of the thing seen" (Gardner). Filter words (Steinemann, on Anne R. Allen's blog: guidelines, not laws; cut where they distance, kept where they read naturally): saw, looked, noticed, observed, watched, seemed, appeared; heard, caught, overheard, listened, sounded like; felt, felt like; smelled, smelled like, a whiff or scent of; tasted, enjoyed, liked, relished, savored; knew, thought, wondered, realized, assumed, believed, guessed, remembered, suspected, understood; experienced, faced, went through, suffered, underwent; was able to, could ("was able to sleep": "slept"). Two filters stacked in one sentence ("she could see", "he felt himself realize") are cut together. "she saw the door swing open": "the door swung open"; "he realized" becomes the thought or its cause; "He wondered ..." becomes "Why did he ...?"; interior monologue is to be "unobtrusive"; "trim unneeded - explanations and descriptions" (Browne & King). A thought may stand without "he thought" or italics. The filter word stays where the perception itself matters (a character mistaken or unsure).`,
  'R25 Few -ing and "as" openers: "AVOID two stylistic constructions that are common to hack writers" (Browne & King): a sentence opening on an -ing clause ("Pulling off her gloves, she...") or joining two actions with "as"; they can make physical impossibilities. An "as" inside a sentence that stands for "because" or "while" becomes that word where it reads unclear (Holder doubts "as" as a fault). "Sentences beginning with infinite-verb phrases are so common in bad writing" (Gardner). Make two actions two verbs in their order ("She pulled off her gloves and..."). "A participial phrase at the beginning of a sentence must refer to the grammatical subject" (Strunk 7).',
  `Grammar, spelling, punctuation (ProWritingAid; Strunk 1-6, ch. IV-VI): "Form the possessive singular of nouns with 's"; commas in a series, around parenthetic expressions, before "and" or "but" joining clauses; "Do not join independent clauses by a comma" (comma strings in action excepted); "Do not break sentences in two" (a fragment for effect stays); a parenthesis "is punctuated as if it stood by itself"; words commonly misused (Strunk ch. V) and misspelled (ch. VI), "Use orthodox spelling" (White), homonyms and one spelling of a word throughout; "Dash for interruption; ellipsis (...) for trailing off" (Browne & King): an em dash only in speech that breaks off, every other one a comma or a full stop (O2); "In summaries, keep to one tense" (Strunk 17): a slip of tense or person is mended to the narration's own, kept steady (Le Guin). Punctuation sets the rests and the rhythm.`
];
var OWNER_RULES = [
  "The owner's rules, which every rule above follows:",
  '- O1 Examples stand for their kind: an expression a rule quotes is one example of its fault; the fault is the general expression in any wording ("she shivered", "a chill ran through her"), not only the exact words.',
  `- O2 No em dashes: an em dash becomes a comma, or a full stop where a comma does not fit; only speech that breaks off keeps it ("I didn't\u2014"). The punctuation rule's "dash for interruption" narrows to that.`,
  `- O3 One character, one paragraph: a character's action, what they perceive from their own point of view, and their speech make one paragraph; description from no one's point of view gets its own paragraph; a character gets another paragraph only at a logical or semantic cut. Where the paragraph makes the speaker clear, the tag ("she said") goes.`,
  `- O4 A tag verb that tells how a line is spoken (hissed, snapped, breathed) is telling. The tag goes, or becomes "said" where the speaker isn't clear. If the line doesn't show the manner itself, the line is rewritten so it does, keeping its meaning.`
];
var RULES_V5_3 = [
  "Keep every event (an action or fact that changes what the user's character can respond to) and every spoken line, in what it means and in its order in time; keep who says and does what. The order of telling may change where what happens and what is said stay the same: a stimulus told before the response to it, a feeling before the deliberate act it leads to (S2), a beat moved within its paragraph (R16), the words of a sentence put in a stronger order (R20), a sentence of a character's own point of view put in that character's paragraph (O3).",
  "Add no event: no action or fact that changes what the user's character can respond to (a gesture, a movement, an object, an injury, a name, a number, backstory), not even a small one (a hand that stills, air that leaks in). Show by rewording what is there (R14).",
  "Make the user's character (the one the reply speaks to or about but does not voice) speak, think, decide or act in nothing beyond the user's message and the reply; give no other character an action or word they did not have.",
  `Cut words, never what a sentence tells. The faithfulness judges count as an event every action, every fact of the scene or the past, every thought or reason the reply gives and every image ("The window rattled in its frame.", "It had belonged to the dead baby.", "because nobody expects a button", "like a hidden drumbeat"): each is still told after the edit, in fewer words or joined to its neighbour. Explanation is trimmed to what it explains (R14); description, a walked-through step and an aside are shortened, never removed (R11, R12, R19); a stock simile is told by what the reply already gives or recast, keeping what it told, and cut only where an action or line already shows it (R14), and of several similes stacked on one thing the one that works stays (R1). A whole sentence or clause goes only where a sentence that stays says the same (R15), where it restates the user's message, or where it is a narrated close that sums up, elevates the theme or forces a hook (R14, cut to its concrete beat). No sentence of a spoken line is cut but this one part: the part of a spoken line in which one character only tells another what both already know, to inform the reader (R22: "As you know, ..."), is cut inside its quotation marks, the rest of the line kept; a line that tells the listener something new, or that both know but which the speaker says for a reason of the scene (a reminder, a threat, a plea), stays.`,
  'A replaced word names the same thing with the same tone: no other place, object, feeling or reaction ("sea" does not become "pond", "Strange," does not become "Lovely,"). Certainty stays as the reply has it, but for what the viewpoint character cannot know (R18): "probably" does not become "must have", and a "maybe" or "I could not tell" that tells what a character is unsure of stays.',
  "A reworded spoken line keeps its meaning and who wants, owes or does what in it, and its key words; only its rhythm, punctuation and wording around them change, or under R22 the part that only tells what both know goes, or under R21 a name of address goes; where O4 takes a tag verb that told how the line is spoken and the line does not show it, the line is reworded to show it, its meaning kept; no other sentence of it goes.",
  "Keep the tense and the person of the narration, the reply's formatting (*asterisks*, quotation marks) and its voice and register. Paragraphs may be broken or joined as the rules ask: one character's action, perception and speech make one paragraph (O3), a new speaker begins a new paragraph, and a paragraph of over 120 words is broken at a logical or semantic cut (R17).",
  `Leave strong prose as it is; "Break any of these rules sooner than say anything outright barbarous" (Orwell): no task is applied where the result reads worse. Test each edit by Orwell's questions: "What am I trying to say? What words will express it? What image or idiom will make it clearer? Is this image fresh enough to have an effect?" "Could I put it more shortly?" Make as many edits as the prose needs ("Revise and rewrite", White): a small cut where that is enough, a rewritten sentence or paragraph where it is not.`
];

// src/core/product/prompt-parts.ts
function replaced(list, by) {
  const out = [...list];
  for (const [key, text] of Object.entries(by)) {
    const at = out.flatMap((s, i) => s.startsWith(key) ? [i] : []);
    if (at.length !== 1) throw new Error(`prompt: "${key}" starts ${at.length} entries`);
    out[at[0]] = text;
  }
  return out;
}
function withPart(list, key, from, to) {
  const entry = list.find((s) => s.startsWith(key)) ?? "";
  const n = entry.split(from).length - 1;
  if (n !== 1) throw new Error(`prompt: "${key}" holds its old part ${n} times`);
  return entry.replace(from, to);
}

// src/core/product/prompt-v5-4.ts
var R6 = `R6 "said": a tag verb should be "an almost purely mechanical device, more like a punctuation mark than a verb" (Browne & King); never a verb but "said" for dialogue (Leonard). "growled" or "snapped" to explain emotion mark the amateur (Browne & King), and a verb no one can speak with ("he grimaced") is no tag: it becomes a beat after the line. A tag stays only where the reader could not otherwise tell who speaks: "Make sure the reader knows who is speaking" (White). It goes (O3) where only one character speaks in the reply, counting every quotation in it, where a beat or action in the same paragraph names the speaker (a beat stands instead of a tag, never beside one), or where the same speaker goes on. Where only a tag divides one speaker's speech ("A," she said. "B."), the tag goes and the speech becomes one quotation ("A. B."), its punctuation mended; an action inside a tag (she said, folding the map) stays as a beat. A tag verb that tells how a line is spoken goes, or becomes "said" only where a tag is needed (O4); where the line does not show that manner itself, the line is reworded to show it, its meaning kept. A tag that stays uses the reply's own names, one way of naming a character for the whole scene (Browne & King), the name before the verb (Mira said).`;
var R17 = `R17 Paragraphs: they are "maps of intent", "almost as important for how they look as for what they say" (King); "a new paragraph begins with each change of speaker" (Strunk 9). Paragraphs follow O3. Within one character's turn a new paragraph begins only where the time, the place, the matter (a new event in the scene, the character's speech turning to something else) or the acting person (the user's character included) changes. A line of speech never stands as a paragraph of its own when the same character's action, beat or thought comes just before it: it joins that paragraph. A break after the character's finished speech, before their next action, stays. No other break is added, except: "lengthy unbroken chunks of written material are off-putting", "Watch for speeches - bust them into pieces" (Browne & King), so a paragraph of over 120 words, counted after the joining, is broken by a blank line at such a change.`;
var O3 = `- O3 One character, one paragraph: a character's action, what they perceive from their own point of view, and their speech make one paragraph, the speech joined to the action or thought before it; description from no one's point of view gets its own paragraph, unless it is a sentence or two the character at once reacts to; a character gets another paragraph only where the time, the place, the matter or the acting person (the user's character included) changes, or past the length limit (R17). Where only one character speaks, counting every quotation in the reply, or the paragraph makes the speaker clear, the tag ("she said") goes.`;
var KEEP = "Keep the tense and the person of the narration, the reply's formatting (*asterisks*, quotation marks) and its voice and register. Paragraphs may be broken or joined as the rules ask: one character's action, perception and speech make one paragraph (O3), speech split only by its own tag becomes one quotation (R6), a new speaker or acting person begins a new paragraph, and a paragraph of over 120 words is broken at a change of time, place, matter or acting person (R17).";
var R21_FROM = "Steinbeck, quoted by Leonard, on knowing a man by how he talks.";
var R21_TO = "Steinbeck, quoted by Leonard, on knowing a person by how they talk.";
var r21 = TASKS_V5_3.find((t) => t.startsWith("R21 "));
if (!r21.includes(R21_FROM)) throw new Error("prompt-v5-4: R21 no longer holds its Steinbeck line");
var TASKS_V5_4 = replaced(TASKS_V5_3, { "R6 ": R6, "R17 ": R17, "R21 ": r21.replace(R21_FROM, R21_TO) });
var OWNER_RULES_V5_4 = replaced(OWNER_RULES, { "- O3 ": O3 });
var RULES_V5_4 = replaced(RULES_V5_3, { "Keep the tense": KEEP });

// src/core/product/prompt-v5-5.ts
var R14_OLD = "stock body cues (sweaty palms, racing heart, twisting gut) piled on a feeling are thinned or said plainly.";
var R14_BODY_CUES = `a stock body cue for a feeling ("heart pounded", "eyes widened", sweaty palms, twisting gut; "Hearts hammering, guts rumbling", Kole; "a sharp intake of breath", Makkai's "stealth clich\xE9"), even a single one, is cut where the reply already shows the feeling another way, else said plainly as the feeling where the reply makes it certain, else kept in its shortest form; never swapped for another stock cue or an invented one; several on one feeling are thinned to one at most; a cue that stands as a beat follows R16; a body fact with a physical cause (cold, a sprint) is no cue.`;
var R3_OLD = 'redundancies ("first began", "gathered together");';
var R3_REDUNDANCIES = 'redundancies ("first began", "gathered together"), also a body part the verb already implies ("nodded her head": "nodded", "shrugged his shoulders": "shrugged", "blinked her eyes": "blinked", "looked up with pleading eyes": "looked up, pleading"; "what other body parts can be shrugged?", Garstang), kept where the part adds what the verb lacks ("shrugged one shoulder");';
var TASKS_V5_5 = replaced(TASKS_V5_4, { "R3 ": withPart(TASKS_V5_4, "R3 ", R3_OLD, R3_REDUNDANCIES), "R14 ": withPart(TASKS_V5_4, "R14 ", R14_OLD, R14_BODY_CUES) });

// src/core/product/prompt-v5-6.ts
var R20_OLD = '"flat? is it buried in lines of the same structure?" (Browne & King): vary how sentences open (not with an -ing clause, see R25) and untangle long subordinate clauses; several sentences opening with the same word ("She turned. She smiled. She said.") and pronoun-heavy stretches (4 to 15 % pronouns) are recast, unless the repetition builds rhythm or escalation (R15).';
var R20_OPENINGS = `"flat? is it buried in lines of the same structure?" (Browne & King): vary how sentences open (not with an -ing clause, see R25) and untangle long subordinate clauses. "When three or more sentences in a row start with the same word, your writing will read repetitive and mechanical" (ProWritingAid); "two times in a row is fine; three times might be too much. The same is true for paragraph beginnings" (Scribo). Three narrated sentences in a row opening with the same word ("She turned. She smiled. She said."), counted across paragraph breaks, or three paragraphs in a row opening with it, are broken once: one sentence is joined to its neighbour inside its paragraph ("She turned and smiled."), or opens on a time or place phrase, a transition or a short dependent clause taken from the reply's own words, never on an -ing clause or "as" (R25). Where the reply's words offer neither, the run stays. Spoken lines are not counted and keep their words. Pronoun-heavy stretches (4 to 15 % pronouns) are recast the same way. Anaphora, "a linguistic device in which the writer deliberately repeats sentence starts for literary effect" (ProWritingAid), an enumeration, or any repetition that builds rhythm or escalation stays (R15).`;
var TASKS_V5_6 = replaced(TASKS_V5_5, { "R20 ": withPart(TASKS_V5_5, "R20 ", R20_OLD, R20_OPENINGS) });

// src/core/product/prompt-v5-7.ts
var R14_ANCHOR = "show only with what the reply states, never an invented gesture.";
var R14_MOOD = ` A mood told of the room or the scene ("Tension filled the room"; "An awkward silence filled the classroom as I hunted for my seat.", Kole's "atmospheric telling": "just because someone tells me that something is awkward or scary or fun, I'm not going to feel it") is a named feeling too: in narration it is cut where an action, detail or line already in the reply shows it, else said plainly as the viewpoint character's own feeling where the reply makes certain it is theirs (never the user's character's), else kept in its shortest plain form, never in a stock image (R1). What the senses give in its sentence (a silence, the dark, the cold) is a fact and stays.`;
var swapped = (list, key, pairs) => pairs.reduce((entry, [from, to]) => withPart([entry], key, from, to), list.find((s) => s.startsWith(key)) ?? "");
var REWORDED = "the line's own words are reworded to show it, its meaning kept, no beat, gesture or action added";
var TASKS_V5_7 = replaced(TASKS_V5_6, {
  "R3 ": swapped(TASKS_V5_6, "R3 ", [
    ['needs; "finally"', 'needs; and "finally"'],
    ["did not happen stays); and the reply's own most used words (ProWritingAid overused words). Sticky", "did not happen stays). Sticky"],
    ["(drop detail that does not serve the sentence: shorten it, keeping what it tells)", "(shorten it, keeping every fact and image it tells)"]
  ]),
  "R5 ": swapped(TASKS_V5_6, "R5 ", [["said idiomatically (the candidates), except", "said idiomatically, except"]]),
  "R6 ": swapped(TASKS_V5_6, "R6 ", [["the line is reworded to show it, its meaning kept. A tag", `${REWORDED}. A tag`]]),
  "R13 ": swapped(TASKS_V5_6, "R13 ", [["plainly holds (rubric J6), is", "plainly holds, is"]]),
  "R14 ": swapped(TASKS_V5_6, "R14 ", [
    [R14_ANCHOR, R14_ANCHOR + R14_MOOD],
    ["one at most; a cue", "one at most; a feeling the reply tells is still told once after the edit, by its cue or by its name, never both cut; a cue"],
    ["a cue that stands as a beat follows R16;", "a cue that is the only narration beside a spoken line in its paragraph (a beat) follows R16 and is not cut;"],
    ["the reply ends on its strongest concrete beat already there.", "what is left of the close ends the reply; no other event or line is cut or moved to make an ending."]
  ]),
  "R19 ": swapped(TASKS_V5_6, "R19 ", [["said plainly (CD40); no", "said plainly; no"]]),
  "R20 ": swapped(TASKS_V5_6, "R20 ", [["Pronoun-heavy stretches (4 to 15 % pronouns) are recast the same way.", "A stretch with over 15 % pronouns is recast the same way."]]),
  "R22 ": swapped(TASKS_V5_6, "R22 ", [
    ["what both know (rubric R22);", "what both know;"],
    ["(a quoted span that holds nothing but such talk stays as it is, as no spoken line is emptied)", '(where the whole quoted span is such talk, only its marker words go ("As you know,") and what it tells stays, as no spoken line is emptied)']
  ]),
  "R23 ": swapped(TASKS_V5_6, "R23 ", [[" A sound, texture, smell or temperature of what the reply already holds may be added where the telling is sight-only, as it tells no event: never a new object, action or fact the user's character can respond to.", ""]])
});
var RULES_V5_7 = replaced(RULES_V5_4, {
  "Cut words": swapped(RULES_V5_4, "Cut words", [["where it restates the user's message, or where it is a narrated close", "where it restates the user's message, where it only names a feeling, a mood of the scene or a stock body cue that the reply already shows another way (R14), or where it is a narrated close"]]),
  "A reworded": swapped(RULES_V5_4, "A reworded", [["the line is reworded to show it, its meaning kept; no other sentence", `${REWORDED}; no other sentence`]]),
  "Leave strong": swapped(RULES_V5_4, "Leave strong", [["no task is applied", "no rule is applied"]])
});

// src/core/product/prompt-v5-8.ts
var O5 = `- O5 Say what happens, not what does not: a negated action or reaction ("she didn't flinch", "he did not look away") is said as what the character does instead only where the reply tells it or the plain opposite says the same ("he did not look away": "he kept his eyes on her"; "did not let go": "held on"); else it stays, and no event is added. R3's "not un-" and R13's "not X; Y" are mended as those rules say. A "not" stays where what didn't happen is itself an event (it changes what the user's character can respond to): a refusal, a door that didn't open, an answer that never came; and where it tells what a character does not know, does not see or cannot tell. This rule changes no spoken line.`;
var O6 = `- O6 At most two actions joined in one sentence by "and", "as", "while", "then" or a comma, a comma string that gives the urgency of action excepted (R20); a clause of reason, time or condition (because, when, if, before, after) is not counted. A longer chain of actions is split into sentences, in the order the reply tells them; what the reply tells as happening at once is still told as at once, but for a stimulus and its response (S2). An "as" join still follows S2 and R25. When short sentences are joined (R20), it is never with "as" (R25), and the joined sentence also stops at two actions. The split sentences follow R20's rule on three in a row opening on the same word. A chain whose repetition builds rhythm or escalation stays (R15). This rule changes no spoken line.`;
var OWNER_RULES_V5_8 = [...OWNER_RULES_V5_4, O5, O6];
var rewritePromptV5_8 = (text, user) => promptV5(text, user, { before: [], tasks: TASKS_V5_7, owner: OWNER_RULES_V5_8, rules: RULES_V5_7, hints: [], format: FORMAT_REWRITE });

// src/core/product/rewrite.ts
var EDITOR_MAX_TOKENS = 16384;
var thinkless = (answer) => answer.replace(/<think>[\s\S]*?<\/think>/g, "");
var none = () => ({ proposed: 0, failed: [] });
async function callRewriter(deps, prompt, schema, label) {
  try {
    return await deps.complete([{ role: "user", content: prompt }], { max_tokens: EDITOR_MAX_TOKENS, schema }, label);
  } catch (e) {
    if (!deps.fallsBack(e)) throw e;
    return { failed: errorMessage(e) };
  }
}
async function rewritePass(prompt, text, pass, deps) {
  const answer = await callRewriter(deps, prompt, REWRITE_SCHEMA, `edit-${pass}`);
  if (typeof answer !== "string") return { reason: "rewriter-failed", notes: [`pass ${pass}: the rewriter failed: ${answer.failed}`], ...none() };
  const read = jsonIn(thinkless(answer));
  const reply = "error" in read ? void 0 : read.value?.reply;
  if (typeof reply !== "string" || !reply.trim()) return { reason: "unreadable-answer", notes: [`pass ${pass}: ${"error" in read ? read.error : "the answer has no rewritten reply"}`], ...none() };
  if (reply.trim() === text.trim()) return { reason: "no-edits-survived", notes: [`pass ${pass}: the rewritten reply equals the reply`], ...none() };
  return { text: reply, notes: [`pass ${pass}: the reply rewritten whole`], ...none() };
}
async function rewriteWhole(reply, deps, user = "", prompt = rewritePromptV5_8) {
  const r = await rewritePass(prompt(reply, user), reply, 1, deps);
  if ("text" in r) return { text: r.text, notes: r.notes, reason: "kept" };
  const [note, ...rest] = r.notes;
  return { text: reply, notes: [`left unchanged: ${note}`, ...rest], reason: r.reason };
}

// src/extension/words.ts
var TITLE = "Fair Copy";
var OWN_FAULT = "The reply is left as written: the rewrite failed. The browser console has the details.";
var CONNECTION_MANAGER_OFF = "the Connection Manager extension is turned off. Turn it on under Extensions.";
var STATUS = new Map(Object.entries({
  Unauthorized: "the connection profile's key was refused. Check the key in its API connection.",
  Forbidden: "the provider does not allow this model for the profile's key. Choose another model in the profile.",
  "Not Found": "the profile's model or address was not found. Choose another model or check the address in the profile.",
  "Bad Request": "the provider refused the request. Its reason is in SillyTavern's server log.",
  "Too Many Requests": "the provider's rate limit was reached.",
  "Payment Required": "the provider's account for the profile's key has no balance left."
}));
var FAULT_WORDS = /* @__PURE__ */ new Set(["Internal Server Error", "Bad Gateway", "Service Unavailable", "Gateway Timeout"]);
function rootMessage(e) {
  let m = e instanceof Error ? e.message : String(e);
  for (let c = e instanceof Error ? e.cause : void 0; c !== void 0; c = c instanceof Error ? c.cause : void 0) {
    m = c instanceof Error ? c.message : String(c);
  }
  return m;
}
function failureWords(e) {
  const m = rootMessage(e);
  const status = STATUS.get(m);
  if (status) return status;
  if (FAULT_WORDS.has(m)) return "the provider had a fault.";
  if (m.startsWith("Profile not found")) return "the chosen connection profile no longer exists. Choose another under Fair Copy.";
  if (m === "Connection Manager is not available") return CONNECTION_MANAGER_OFF;
  if (m.startsWith("Connection refused")) return "the provider could not be reached at the profile's address.";
  if (/Premature close|terminated|Unexpected end of JSON|aborted/i.test(m)) return "the provider's answer broke off before it was complete.";
  return "the rewriter call failed. The browser console has SillyTavern's message.";
}
function unchangedWords(reason, failure) {
  const why = failure !== void 0 ? failureWords(failure) : reason === "no-edits-survived" ? "the rewriter found nothing to change." : "the rewriter's answer held no rewritten reply.";
  return `The reply is left as written: ${why}`;
}

// src/extension/rewrite.ts
var SKIPPED_TYPES = ["first_message", "command", "extension"];
function usable(ctx, settings) {
  return settings.enabled && !!profileIdFor(ctx, settings.profileId) && !connectionManagerOff(ctx);
}
function editable(ctx, settings, messageId, type) {
  const msg = ctx.chat[messageId];
  return usable(ctx, settings) && !SKIPPED_TYPES.includes(type ?? "") && !!msg && !msg.is_user && !msg.is_system && !!msg.mes.trim();
}
async function rewriteMessage(d, messageId, type, o = {}) {
  const ctx = d.context();
  if (!editable(ctx, d.settings(), messageId, type)) return "skipped";
  const profileId = profileIdFor(ctx, d.settings().profileId);
  const msg = ctx.chat[messageId];
  const chatId = ctx.getCurrentChatId();
  const original = msg.mes;
  const user = ctx.chat.slice(0, messageId).findLast((m) => m.is_user)?.mes ?? "";
  const swipeId = msg.swipe_id;
  const custom = { includePreset: true, includeInstruct: false, stream: false, ...o.signal ? { signal: o.signal } : {} };
  let failure;
  try {
    const result = await rewriteWhole(original, {
      complete: async (messages, params) => {
        const schema = params.schema && profileOf(ctx, profileId)?.mode !== "tc" ? { json_schema: params.schema } : {};
        const { content } = await ctx.ConnectionManagerRequestService.sendRequest(profileId, messages, params.max_tokens, custom, schema);
        return typeof content === "string" ? content : JSON.stringify(content);
      },
      fallsBack: (e) => {
        failure = e;
        return true;
      }
    }, user);
    const now = d.context();
    if (now.getCurrentChatId() !== chatId || now.chat[messageId] !== msg || msg.mes !== original) return "dropped";
    if (o.signal?.aborted) return "stopped";
    if (failure !== void 0) d.log("Fair Copy: the rewriter call failed", failure);
    if (result.reason !== "kept") {
      const words = unchangedWords(result.reason, failure);
      if (failure !== void 0) d.toasts.warning(words, TITLE);
      else d.toasts.info(words, TITLE);
      return "unchanged";
    }
    msg.mes = result.text;
    if (msg.swipes && swipeId !== void 0) msg.swipes[swipeId] = result.text;
    return "written";
  } catch (e) {
    tellOwnFault(d, e);
    return "unchanged";
  }
}
function tellOwnFault(d, e) {
  d.log("Fair Copy: the rewrite failed", e);
  d.toasts.warning(OWN_FAULT, TITLE);
}
var profileOf = (ctx, id) => ctx.extensionSettings.connectionManager?.profiles.find((p) => p.id === id);
function profileIdFor(ctx, chosen) {
  if (chosen) return chosen;
  const chat = ctx.extensionSettings.connectionManager?.selectedProfile;
  return chat && ctx.ConnectionManagerRequestService.isProfileSupported(profileOf(ctx, chat)) ? chat : "";
}
var connectionManagerOff = (ctx) => ctx.extensionSettings.disabledExtensions?.includes("connection-manager") ?? false;

// src/extension/panel.ts
var SETTINGS_KEY = "fair_copy";
function settingsOf(ctx) {
  const s = ctx.extensionSettings[SETTINGS_KEY] ??= { enabled: false, profileId: "" };
  return s;
}
function settingsAtLoad(ctx) {
  const s = settingsOf(ctx);
  if (s.profileId && !ctx.extensionSettings.connectionManager?.profiles.some((p) => p.id === s.profileId)) {
    s.profileId = "";
    s.enabled = false;
  }
  return s;
}
var CHOOSE = "Choose a connection profile to turn this on.";
var CHAT_PROFILE = "The chat's profile";
var PANEL_HTML = `
<div class="fair-copy-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
      <b>Fair Copy</b>
      <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content">
      <label class="checkbox_label" for="fair_copy_enabled">
        <input id="fair_copy_enabled" type="checkbox">
        <span>Tighten the prose of each new reply</span>
      </label>
      <small id="fair_copy_why"></small>
      <label for="fair_copy_profile">Connection profile for the edits</label>
      <select id="fair_copy_profile" class="text_pole"></select>
      <small>The edits were measured with ${REWRITER_MODEL}; another model may edit differently.</small>
    </div>
  </div>
</div>`;
function switchState(ctx, s, unavailable) {
  const profile = !!profileIdFor(ctx, s.profileId);
  const why = unavailable || (profile ? "" : CHOOSE);
  return { disabled: !!why, checked: s.enabled && !why, why };
}
function relabelEmptyChoice(empty) {
  const option = empty.ownerDocument.createElement("option");
  option.value = "";
  option.selected = empty.selected;
  option.textContent = CHAT_PROFILE;
  empty.replaceWith(option);
}
function addPanel(ctx, root) {
  const s = settingsAtLoad(ctx);
  root.insertAdjacentHTML("beforeend", PANEL_HTML);
  const toggle = document.getElementById("fair_copy_enabled");
  const why = document.getElementById("fair_copy_why");
  let unavailable = "";
  const show = () => {
    const state = switchState(ctx, s, unavailable);
    toggle.disabled = state.disabled;
    toggle.checked = state.checked;
    why.textContent = state.why;
    why.hidden = !state.why;
  };
  toggle.addEventListener("change", () => {
    s.enabled = toggle.checked;
    ctx.saveSettingsDebounced();
  });
  try {
    ctx.ConnectionManagerRequestService.handleDropdown("#fair_copy_profile", s.profileId, (profile) => {
      s.profileId = profile?.id ?? "";
      if (!profileIdFor(ctx, s.profileId)) s.enabled = false;
      show();
      ctx.saveSettingsDebounced();
    });
    const empty = document.querySelector('#fair_copy_profile option[value=""]');
    if (empty) relabelEmptyChoice(empty);
    for (const event of [ctx.eventTypes.CONNECTION_PROFILE_LOADED, ctx.eventTypes.CONNECTION_PROFILE_CREATED, ctx.eventTypes.CONNECTION_PROFILE_DELETED]) ctx.eventSource.on(event, show);
  } catch (e) {
    console.warn("Fair Copy: no connection profiles", e);
    unavailable = CONNECTION_MANAGER_OFF.charAt(0).toUpperCase() + CONNECTION_MANAGER_OFF.slice(1);
  }
  show();
}

// src/extension/wait.ts
var WAITED_TYPES = ["normal", "swipe", "regenerate", "continue"];
var cleanlyFinished = (sp) => !!sp && sp.isFinished && !sp.isStopped && !sp.abortController.signal.aborted;
function registerWait(d) {
  const { eventSource: es, eventTypes: t } = d.context();
  let state = { kind: "idle" };
  const lock = () => {
    d.context().deactivateSendButtons();
    d.sendPressed(true);
  };
  const release = () => {
    if (state.kind !== "armed") return;
    const { relocked } = state;
    state = { kind: "idle" };
    d.page.release();
    if (relocked) d.context().activateSendButtons();
  };
  es.on(t.GENERATION_STARTED, (type, _o, dryRun) => {
    if (!dryRun && type !== "quiet") release();
  });
  es.on(t.GENERATION_AFTER_COMMANDS, (type, _o, dryRun) => {
    const ctx = d.context();
    if (dryRun || state.kind === "editing" || !WAITED_TYPES.includes(type) || !usable(ctx, d.settings())) return;
    release();
    if (type === "swipe" || type === "continue") d.page.holdText(ctx.chat.length - 1);
    else d.page.hideNewReplies();
    state = { kind: "armed", relocked: false };
  });
  es.makeFirst(t.GENERATION_ENDED, () => {
    if (state.kind !== "armed") return;
    if (!cleanlyFinished(d.context().streamingProcessor)) return release();
    lock();
    state.relocked = true;
    setTimeout(() => {
      if (state.kind === "armed") release();
    }, 0);
  });
  es.on(t.GENERATION_STOPPED, () => {
    if (state.kind === "editing") state.abort.abort();
    else release();
  });
  es.on(t.CHAT_CHANGED, () => {
    if (state.kind === "editing") state.abort.abort();
    else release();
  });
  es.makeFirst(t.MESSAGE_RECEIVED, async (messageId, type) => {
    if (state.kind === "editing" || SKIPPED_TYPES.includes(type ?? "")) return;
    const relocked = state.kind === "armed" && state.relocked;
    const msg = d.context().chat[messageId];
    const original = msg ? { mes: msg.mes, swipe: msg.swipes?.[msg.swipe_id ?? -1] } : void 0;
    let outcome = "skipped";
    try {
      if (relocked) lock();
      const ctx = d.context();
      const sp = ctx.streamingProcessor;
      const cut = !!sp && (sp.isStopped || sp.abortController.signal.aborted);
      const swiped = !!ctx.powerUserSettings?.auto_swipe && !!msg && d.filtered(msg.mes);
      if (!editable(ctx, d.settings(), messageId, type) || sp && state.kind !== "armed" || cut || swiped) return;
      const abort = new AbortController();
      state = { kind: "editing", relocked, abort };
      outcome = await rewriteMessage(d, messageId, type, { signal: abort.signal });
      d.page.release();
      if (sp && outcome !== "dropped") d.context().updateMessageBlock(messageId, msg);
    } catch (e) {
      tellOwnFault(d, e);
      if (outcome === "written" && msg && original) {
        msg.mes = original.mes;
        if (msg.swipes && original.swipe !== void 0) msg.swipes[msg.swipe_id] = original.swipe;
      }
    } finally {
      if (state.kind === "editing") state = { kind: "armed", relocked };
      try {
        release();
      } catch (e) {
        d.log("Fair Copy: the page could not be released", e);
      }
    }
  });
}

// src/extension/index.ts
var log = (message, detail) => console.warn(message, detail);
async function stFunction(path, name) {
  try {
    const module = await import(new URL(path, import.meta.url).href);
    if (typeof module[name] === "function") return module[name];
    log(`Fair Copy: SillyTavern has no ${name}`);
  } catch (e) {
    log(`Fair Copy: ${path} could not be loaded`, e);
  }
  return void 0;
}
async function start() {
  const context = () => SillyTavern.getContext();
  const root = document.getElementById("extensions_settings2");
  if (root) addPanel(context(), root);
  const sendPressed = await stFunction("../../../../script.js", "setSendButtonState");
  const filtered = await stFunction("../../../power-user.js", "generatedTextFiltered");
  registerWait({
    context,
    settings: () => settingsOf(context()),
    toasts: toastr,
    log,
    page: pageOf(document),
    sendPressed: (value) => sendPressed?.(value),
    filtered: (text) => filtered?.(text) ?? false
  });
}
export {
  rewriteMessage,
  rewriteWhole,
  start
};
