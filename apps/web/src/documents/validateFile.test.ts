import { validateFile } from './validateFile';

const TEN_MB = 10 * 1024 * 1024;

describe('validateFile', () => {
  it.each(['a.pdf', 'a.doc', 'a.docx', 'a.jpg', 'a.jpeg', 'A.PNG'])('accepts %s up to 10 MB', (name) => {
    expect(validateFile(name, TEN_MB)).toBe('');
  });

  it('refuses a file just over 10 MB', () => {
    expect(validateFile('a.png', TEN_MB + 1)).toContain('10 MB');
  });

  it('refuses other types', () => {
    expect(validateFile('a.xlsx', 1)).toContain('can’t be attached');
    expect(validateFile('noextension', 1)).toContain('can’t be attached');
  });
});
