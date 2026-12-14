export type CaseFile = {
  n: number;
  slug: string;
  theme: 'hidden-past' | 'hidden-hand' | 'hidden-now';
  title: string;
  claim: string;
  first: string;
  record: string[];
  gap: string;
  changeMind: string;
  sources: string[];
};
