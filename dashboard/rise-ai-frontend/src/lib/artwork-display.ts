export type ArtKey =
  | 'library'
  | 'water'
  | 'waterStory'
  | 'classroom'
  | 'meal'
  | 'scholarship'
  | 'health'
  | 'playground'
  | 'bridge';

export const artLabels: Record<ArtKey, string> = {
  library: 'góc thư viện nhỏ với kệ sách và chồng sách',
  water: 'tháp nước, bể chứa và dòng nước',
  waterStory: 'dòng nước mát từ nguồn cao chảy qua công trình cấp nước sạch cộng đồng',
  classroom: 'dãy phòng học nhỏ với mái sửa mới',
  meal: 'nồi cơm lớn, hơi nóng và những chiếc bát',
  scholarship: 'cuốn sách mở trước con đường dẫn tới trường',
  health: 'trạm y tế nhỏ và hộp sơ cứu',
  playground: 'khung xích đu và cầu trượt',
  bridge: 'cây cầu bộ hành nhỏ bắc qua suối',
};

export function categoryToArtKey(cat?: string, slug?: string, isStory = false): ArtKey {
  if (isStory && (cat === 'WATER_SANITATION' || slug?.includes('nuoc-sach') || slug?.includes('water'))) {
    return 'waterStory';
  }
  if (cat === 'WATER_SANITATION' || slug?.includes('nuoc-sach') || slug?.includes('water')) return 'water';
  if (cat === 'FOOD_SECURITY' || slug?.includes('bua-com') || slug?.includes('meal')) return 'meal';
  if (cat === 'SCHOLARSHIP' || slug?.includes('hoc-bong')) return 'scholarship';
  if (cat === 'HEALTH' || slug?.includes('y-te')) return 'health';
  if (slug?.includes('thu-vien') || slug?.includes('library')) return 'library';
  if (slug?.includes('san-choi') || slug?.includes('playground')) return 'playground';
  if (slug?.includes('cau-') || slug?.includes('bridge')) return 'bridge';
  if (cat === 'INFRASTRUCTURE' || slug?.includes('lop-hoc') || slug?.includes('sua-mai')) return 'classroom';
  if (cat === 'COMMUNITY') return 'bridge';
  if (cat === 'EDUCATION') return 'library';
  return 'library';
}
