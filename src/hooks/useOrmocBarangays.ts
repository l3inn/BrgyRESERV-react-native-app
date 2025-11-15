import { useMemo } from 'react';

// Ormoc City, Leyte barangays data from PSGC
const ormocBarangays = [
  { code: '08373600001', name: 'Airport', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600002', name: 'Alegria', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600003', name: 'Alta Vista', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600004', name: 'Bagongbong', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600005', name: 'Bagong Buhay', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600006', name: 'Bantigue', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600007', name: 'Batuan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600008', name: 'Bayog', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600009', name: 'Biliboy', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600010', name: 'Cabaon-an', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600011', name: 'Cabintan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600012', name: 'Cabulihan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600013', name: 'Cagbuhangin', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600014', name: 'Camp Downes', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600015', name: 'Can-adieng', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600016', name: 'Can-untog', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600017', name: 'Catmon', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600018', name: 'Cogon Combado', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600019', name: 'Concepcion', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600020', name: 'Curva', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600021', name: 'Danhug (Lili-on)', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600022', name: 'Dayhagan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600023', name: 'Dolores', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600024', name: 'Domonar', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600025', name: 'Don Carlos B. Rivilla Sr. (Boroc)', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600026', name: 'Don Felipe Larrazabal', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600027', name: 'Don Potenciano Larrazabal', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600028', name: 'Doña Feliza Z. Mejia', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600029', name: 'Donghol', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600030', name: 'East (Poblacion - Super Barangay)', level: 'Super Barangay', parentCode: '08373600000' },
  { code: '08373600031', name: 'Esperanza', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600032', name: 'Gaas', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600033', name: 'Green Valley', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600034', name: 'Guintigui-an', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600035', name: 'Hibunawon', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600036', name: 'Hugpa', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600037', name: 'Ipil', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600038', name: 'Juaton', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600039', name: 'Kadaohan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600040', name: 'Labrador (Balion)', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600041', name: 'Lake Danao', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600042', name: 'Lao', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600043', name: 'Leondoni', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600044', name: 'Libertad', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600045', name: 'Liberty', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600046', name: 'Licuma', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600047', name: 'Liloan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600048', name: 'Linao', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600049', name: 'Luna', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600050', name: 'Mabato', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600051', name: 'Mabini', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600052', name: 'Macabug', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600053', name: 'Magaswi', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600054', name: 'Mahayag', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600055', name: 'Mahayahay', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600056', name: 'Manlilinao', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600057', name: 'Margen', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600058', name: 'Mas-in', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600059', name: 'Matica-a', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600060', name: 'Milagro', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600061', name: 'Monterico', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600062', name: 'Nasunogan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600063', name: 'Naungan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600064', name: 'North (Poblacion - Super Barangay)', level: 'Super Barangay', parentCode: '08373600000' },
  { code: '08373600065', name: 'Nueva Sociedad', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600066', name: 'Nueva Vista', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600067', name: 'Patag', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600068', name: 'Punta', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600069', name: 'Quezon, Jr.', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600070', name: 'Rufina M. Tan (Rawis)', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600071', name: 'Sabang Bao', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600072', name: 'Salvacion', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600073', name: 'San Antonio', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600074', name: 'San Isidro', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600075', name: 'San Jose', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600076', name: 'San Juan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600077', name: 'San Pablo (Simangan)', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600078', name: 'San Vicente', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600079', name: 'Santo Niño', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600080', name: 'South (Poblacion - Super Barangay)', level: 'Super Barangay', parentCode: '08373600000' },
  { code: '08373600081', name: 'Sumangga', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600082', name: 'Tambulilid', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600083', name: 'Tongonan', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600084', name: 'Valencia', level: 'Barangay', parentCode: '08373600000' },
  { code: '08373600085', name: 'West (Poblacion - Super Barangay)', level: 'Super Barangay', parentCode: '08373600000' }
];

export interface OrmocBarangay {
  code: string;
  name: string;
  level: string;
  parentCode: string;
}

export interface UseOrmocBarangaysReturn {
  ormocBarangays: OrmocBarangay[];
  loading: boolean;
  error: string | null;
  getBarangayByCode: (code: string) => OrmocBarangay | undefined;
  getBarangayByName: (name: string) => OrmocBarangay | undefined;
}

/**
 * Custom hook for managing Ormoc City barangays data
 * @returns Object containing barangays data and utility functions
 */
export const useOrmocBarangays = (): UseOrmocBarangaysReturn => {
  // Since we're using hardcoded data, there's no loading or error state
  const loading = false;
  const error = null;

  // Utility function to get barangay by code
  const getBarangayByCode = (code: string): OrmocBarangay | undefined => {
    return ormocBarangays.find(barangay => barangay.code === code);
  };

  // Utility function to get barangay by name
  const getBarangayByName = (name: string): OrmocBarangay | undefined => {
    return ormocBarangays.find(barangay => 
      barangay.name.toLowerCase() === name.toLowerCase()
    );
  };

  return {
    ormocBarangays,
    loading,
    error,
    getBarangayByCode,
    getBarangayByName
  };
};

export default useOrmocBarangays;