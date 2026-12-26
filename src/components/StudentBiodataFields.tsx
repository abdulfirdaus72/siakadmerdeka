import React from 'react';
import { StudentBiodata } from '../types/academic';

interface StudentBiodataFieldsProps {
  gender: 'L' | 'P' | '';
  onGenderChange: (gender: 'L' | 'P' | '') => void;
  nickname?: string;
  onNicknameChange?: (nickname: string) => void;
  biodata: StudentBiodata;
  onChange: (next: StudentBiodata) => void;
}

const RELIGION_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
  'Kepercayaan terhadap Tuhan YME',
];

const FAMILY_STATUS_OPTIONS = ['Anak Kandung', 'Anak Tiri', 'Anak Angkat'];

export const StudentBiodataFields: React.FC<StudentBiodataFieldsProps> = ({
  gender,
  onGenderChange,
  nickname,
  onNicknameChange,
  biodata,
  onChange,
}) => {
  const setField = (key: keyof StudentBiodata, value: string) => {
    onChange({ ...biodata, [key]: value });
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div>
        <p className="text-xs font-semibold text-slate-900">
          Kelengkapan Biodata Peserta Didik (Format e-Rapor)
        </p>
        <p className="text-[11px] text-slate-500">
          Digunakan pada Sampul Rapor dan halaman Identitas Peserta Didik (17 butir).
        </p>
      </div>

      {/* Bagian 1: Identitas Pribadi */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold text-blue-800">A. Identitas Pribadi & Asal Sekolah</p>

        {onNicknameChange && (
          <div>
            <label htmlFor="bio-nickname" className="block text-[11px] font-medium text-slate-700">
              Nama Panggilan
            </label>
            <input
              id="bio-nickname"
              type="text"
              maxLength={80}
              value={nickname ?? ''}
              onChange={(e) => onNicknameChange(e.target.value)}
              placeholder="Contoh: Naufal"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-nis" className="block text-[11px] font-medium text-slate-700">
              Nomor Induk Sekolah (NIS)
            </label>
            <input
              id="bio-nis"
              type="text"
              maxLength={40}
              value={biodata.nis ?? ''}
              onChange={(e) => setField('nis', e.target.value)}
              placeholder="242510282"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>

          <div>
            <label htmlFor="bio-gender" className="block text-[11px] font-medium text-slate-700">
              Jenis Kelamin
            </label>
            <select
              id="bio-gender"
              value={gender}
              onChange={(e) => onGenderChange(e.target.value as 'L' | 'P' | '')}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">Pilih jenis kelamin</option>
              <option value="L">Laki-Laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-birth-place" className="block text-[11px] font-medium text-slate-700">
              Tempat Lahir
            </label>
            <input
              id="bio-birth-place"
              type="text"
              maxLength={80}
              value={biodata.birthPlace ?? ''}
              onChange={(e) => setField('birthPlace', e.target.value)}
              placeholder="Bandung Barat"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>

          <div>
            <label htmlFor="bio-birth-date" className="block text-[11px] font-medium text-slate-700">
              Tanggal Lahir
            </label>
            <input
              id="bio-birth-date"
              type="date"
              value={biodata.birthDate ?? ''}
              onChange={(e) => setField('birthDate', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label htmlFor="bio-religion" className="block text-[11px] font-medium text-slate-700">
              Agama
            </label>
            <select
              id="bio-religion"
              value={biodata.religion ?? ''}
              onChange={(e) => setField('religion', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">Pilih agama</option>
              {RELIGION_OPTIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bio-family-status" className="block text-[11px] font-medium text-slate-700">
              Status dalam Keluarga
            </label>
            <select
              id="bio-family-status"
              value={biodata.familyStatus ?? ''}
              onChange={(e) => setField('familyStatus', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">Pilih status</option>
              {FAMILY_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bio-child-order" className="block text-[11px] font-medium text-slate-700">
              Anak ke
            </label>
            <input
              id="bio-child-order"
              type="text"
              maxLength={10}
              value={biodata.childOrder ?? ''}
              onChange={(e) => setField('childOrder', e.target.value)}
              placeholder="1"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>
        </div>

        <div>
          <label htmlFor="bio-address" className="block text-[11px] font-medium text-slate-700">
            Alamat Peserta Didik
          </label>
          <input
            id="bio-address"
            type="text"
            maxLength={300}
            value={biodata.address ?? ''}
            onChange={(e) => setField('address', e.target.value)}
            placeholder="Kp. Saar Mutiara RT/RW 003/006 Ds. Karangtanjung, Cililin"
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-phone" className="block text-[11px] font-medium text-slate-700">
              Nomor Telepon Rumah / HP
            </label>
            <input
              id="bio-phone"
              type="text"
              maxLength={30}
              value={biodata.phone ?? ''}
              onChange={(e) => setField('phone', e.target.value)}
              placeholder="088223041014"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>

          <div>
            <label htmlFor="bio-prev-school" className="block text-[11px] font-medium text-slate-700">
              Sekolah Asal (SMP / MTs)
            </label>
            <input
              id="bio-prev-school"
              type="text"
              maxLength={120}
              value={biodata.previousSchool ?? ''}
              onChange={(e) => setField('previousSchool', e.target.value)}
              placeholder="SMP NEGERI 1 CILILIN"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-accepted-grade" className="block text-[11px] font-medium text-slate-700">
              Diterima di Sekolah Ini (Di Kelas)
            </label>
            <input
              id="bio-accepted-grade"
              type="text"
              maxLength={20}
              value={biodata.acceptedGrade ?? ''}
              onChange={(e) => setField('acceptedGrade', e.target.value)}
              placeholder="X"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>

          <div>
            <label htmlFor="bio-accepted-date" className="block text-[11px] font-medium text-slate-700">
              Pada Tanggal Diterima
            </label>
            <input
              id="bio-accepted-date"
              type="date"
              value={biodata.acceptedDate ?? ''}
              onChange={(e) => setField('acceptedDate', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* Bagian 2: Data Orang Tua */}
      <div className="space-y-2.5 border-t border-slate-200 pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-blue-800">B. Data Orang Tua</p>
          {biodata.address && (
            <button
              type="button"
              onClick={() => setField('parentAddress', biodata.address ?? '')}
              className="text-[11px] font-semibold text-blue-700 hover:underline"
            >
              Samakan Alamat Siswa
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-father-name" className="block text-[11px] font-medium text-slate-700">
              Nama Ayah
            </label>
            <input
              id="bio-father-name"
              type="text"
              maxLength={120}
              value={biodata.fatherName ?? ''}
              onChange={(e) => setField('fatherName', e.target.value)}
              placeholder="Samsul Anwar"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bio-mother-name" className="block text-[11px] font-medium text-slate-700">
              Nama Ibu
            </label>
            <input
              id="bio-mother-name"
              type="text"
              maxLength={120}
              value={biodata.motherName ?? ''}
              onChange={(e) => setField('motherName', e.target.value)}
              placeholder="Risma Hesty"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-father-occ" className="block text-[11px] font-medium text-slate-700">
              Pekerjaan Ayah
            </label>
            <input
              id="bio-father-occ"
              type="text"
              maxLength={80}
              value={biodata.fatherOccupation ?? ''}
              onChange={(e) => setField('fatherOccupation', e.target.value)}
              placeholder="Buruh / Wiraswasta / PNS"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bio-mother-occ" className="block text-[11px] font-medium text-slate-700">
              Pekerjaan Ibu
            </label>
            <input
              id="bio-mother-occ"
              type="text"
              maxLength={80}
              value={biodata.motherOccupation ?? ''}
              onChange={(e) => setField('motherOccupation', e.target.value)}
              placeholder="Karyawan Swasta / Ibu Rumah Tangga"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-parent-addr" className="block text-[11px] font-medium text-slate-700">
              Alamat Orang Tua
            </label>
            <input
              id="bio-parent-addr"
              type="text"
              maxLength={300}
              value={biodata.parentAddress ?? ''}
              onChange={(e) => setField('parentAddress', e.target.value)}
              placeholder="Kp. Saar Mutiara RT/RW 003/006..."
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bio-parent-phone" className="block text-[11px] font-medium text-slate-700">
              Nomor Telepon Rumah Orang Tua
            </label>
            <input
              id="bio-parent-phone"
              type="text"
              maxLength={30}
              value={biodata.parentPhone ?? ''}
              onChange={(e) => setField('parentPhone', e.target.value)}
              placeholder="08..."
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* Bagian 3: Data Wali (Opsional) */}
      <div className="space-y-2.5 border-t border-slate-200 pt-3">
        <p className="text-[11px] font-semibold text-blue-800">
          C. Data Wali Peserta Didik (Opsional)
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-guardian-name" className="block text-[11px] font-medium text-slate-700">
              Nama Wali Siswa
            </label>
            <input
              id="bio-guardian-name"
              type="text"
              maxLength={120}
              value={biodata.guardianName ?? ''}
              onChange={(e) => setField('guardianName', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bio-guardian-occ" className="block text-[11px] font-medium text-slate-700">
              Pekerjaan Wali
            </label>
            <input
              id="bio-guardian-occ"
              type="text"
              maxLength={80}
              value={biodata.guardianOccupation ?? ''}
              onChange={(e) => setField('guardianOccupation', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="bio-guardian-addr" className="block text-[11px] font-medium text-slate-700">
              Alamat Wali Peserta Didik
            </label>
            <input
              id="bio-guardian-addr"
              type="text"
              maxLength={300}
              value={biodata.guardianAddress ?? ''}
              onChange={(e) => setField('guardianAddress', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bio-guardian-phone" className="block text-[11px] font-medium text-slate-700">
              Nomor Telepon Rumah Wali
            </label>
            <input
              id="bio-guardian-phone"
              type="text"
              maxLength={30}
              value={biodata.guardianPhone ?? ''}
              onChange={(e) => setField('guardianPhone', e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
