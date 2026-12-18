import { useId, useState, type DragEvent } from 'react';
import styles from './FileDropzone.module.css';

type Props = {
  accept: string;
  hint: string;
  onFile: (file: File) => void;
};

export default function FileDropzone({ accept, hint, onFile }: Props) {
  const inputId = useId();
  const hintId = useId();
  const [isOver, setIsOver] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  }

  return (
    <div
      data-testid="dropzone"
      className={`${styles.dropzone} ${isOver ? styles.isOver : ''}`}
      onDragEnter={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsOver(false);
      }}
      onDrop={handleDrop}
    >
      <svg className={`icon ${styles.icon}`} aria-hidden="true">
        <use href="#i-plus" />
      </svg>
      <label htmlFor={inputId} className="btn btn-primary">
        Choose file
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        aria-describedby={hintId}
        className={styles.input}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
      <span className="field-hint" id={hintId}>
        {hint}
      </span>
    </div>
  );
}
