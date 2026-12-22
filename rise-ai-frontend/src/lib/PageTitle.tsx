import { useEffect } from 'react';

export function PageTitle({ name }: { name: string }) {
  useEffect(() => {
    document.title = name + ' | Rise AI';
  }, [name]);
  return null;
}
