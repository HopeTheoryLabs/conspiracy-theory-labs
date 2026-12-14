/**
 * Act 3 — The Veil. Act meta from act3-cases.json.
 * The text is used as written: no line is added, softened or edited.
 */
export type Rung = { id: string; label: string; text: string };
export type ThemeMeta = { id: string; title: string; note: string };
export type ShapeField = { id: string; label: string; text?: string };

export const ACT3_META = {
  id: 'act3',
  title: 'The Veil',
  subtitle: 'After the prophets, the record and the claims',
  note:
    "Act 3 has no ayat. It does not judge. It shows what is written, who wrote it first, what the record holds, and what would change the reader's mind.",
  ladder: [
    {
      id: 'revealed',
      label: 'Revealed',
      text: 'What the Quran says. Source: the Quran itself, with reference.',
    },
    {
      id: 'recorded',
      label: 'Recorded',
      text: 'What a dated document, dig, photograph or instrument shows. The source can be checked.',
    },
    {
      id: 'claimed',
      label: 'Claimed',
      text: 'What someone says happened. Interesting, not yet proof. Always shown with its first appearance.',
    },
  ] as Rung[],
  themes: [
    {
      id: 'hidden-past',
      title: 'The Hidden Past',
      note: 'Claims about deep time, lost cities and the origins of religion.',
    },
    {
      id: 'hidden-hand',
      title: 'The Hidden Hand',
      note: 'Claims about states, money and power that act in secret.',
    },
    {
      id: 'hidden-now',
      title: 'The Hidden Now',
      note: 'Claims about technology, medicine and the world we live inside.',
    },
  ] as ThemeMeta[],
  caseShape: [
    { id: 'claim', label: 'The claim' },
    { id: 'first', label: 'First appearance', text: 'When and where the claim starts. The earliest trace we can name.' },
    { id: 'record', label: 'What the record shows', text: 'Two to four checks a reader can make.' },
    { id: 'gap', label: 'The gap', text: 'What is still unexplained, weak or withheld. Said plainly.' },
    {
      id: 'changeMind',
      label: 'What would change your mind',
      text: 'The evidence that would settle it, for either side.',
    },
    { id: 'sources', label: 'Where to look', text: 'Named documents, papers or archives. No blogs.' },
  ] as ShapeField[],
};

export const shapeLabel = (id: string): string =>
  ACT3_META.caseShape.find((f) => f.id === id)?.label ?? id;
