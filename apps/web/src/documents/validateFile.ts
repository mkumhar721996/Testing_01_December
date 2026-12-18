export const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png';
const EXTENSIONS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'];

export const typeMessage = (name: string) =>
  `“${name}” can’t be attached. Choose a PDF, Word document (.doc, .docx) or a JPEG or PNG image.`;

export const sizeMessage = (name: string) =>
  `“${name}” is over the 10 MB limit. Choose a smaller file or compress it.`;

/** Mirrors the server's checks; returns an error message, or '' when the file can be attached. */
export function validateFile(name: string, bytes: number): string {
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  if (!EXTENSIONS.includes(extension)) return typeMessage(name);
  if (bytes > MAX_BYTES) return sizeMessage(name);
  return '';
}
