export interface Station {
  code: string
  name: string
}

export const STATIONS: Station[] = [
  { code: 'JY01', name: '東京' },
  { code: 'JY02', name: '有楽町' },
  { code: 'JY03', name: '新橋' },
  { code: 'JY04', name: '浜松町' },
  { code: 'JY05', name: '田町' },
  { code: 'JY06', name: '高輪ゲートウェイ' },
  { code: 'JY07', name: '品川' },
  { code: 'JY08', name: '大崎' },
  { code: 'JY09', name: '五反田' },
  { code: 'JY10', name: '目黒' },
  { code: 'JY11', name: '恵比寿' },
  { code: 'JY12', name: '渋谷' },
  { code: 'JY13', name: '原宿' },
  { code: 'JY14', name: '代々木' },
  { code: 'JY15', name: '新宿' },
  { code: 'JY16', name: '新大久保' },
  { code: 'JY17', name: '高田馬場' },
  { code: 'JY18', name: '目白' },
  { code: 'JY19', name: '池袋' },
  { code: 'JY20', name: '大塚' },
  { code: 'JY21', name: '巣鴨' },
  { code: 'JY22', name: '駒込' },
  { code: 'JY23', name: '田端' },
  { code: 'JY24', name: '西日暮里' },
  { code: 'JY25', name: '日暮里' },
  { code: 'JY26', name: '鶯谷' },
  { code: 'JY27', name: '上野' },
  { code: 'JY28', name: '御徒町' },
  { code: 'JY29', name: '秋葉原' },
  { code: 'JY30', name: '神田' },
]

export function stationForSeat(seatOrder: number): Station {
  const index = ((seatOrder % STATIONS.length) + STATIONS.length) % STATIONS.length
  return STATIONS[index]
}
