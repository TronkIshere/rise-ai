import { Artwork } from './Artwork';

interface ArtworkProps {
  scene: 'library' | 'water';
  className?: string;
  label?: string;
}

export function HeroArtwork({ scene, className = '', label }: ArtworkProps) {
  return <Artwork art={scene} className={className} label={label} />;
}
