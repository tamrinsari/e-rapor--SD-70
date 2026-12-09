/* Mesin Cetak PDF Siap Jilid (100% Offline, Print-Ready A4 / F4) */
(function(global) {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTanggalIndo(tglStr) {
    if (!tglStr) return '....................';
    const bulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const parts = String(tglStr).split('-');
    if (parts.length === 3) {
      const y = parts[0], m = parseInt(parts[1], 10) - 1, d = parseInt(parts[2], 10);
      if (m >= 0 && m < 12 && !isNaN(d)) return `${d} ${bulan[m]} ${y}`;
    }
    return tglStr;
  }

  function getFase(tingkat) {
    const t = Number(tingkat) || 1;
    if (t <= 2) return 'A';
    if (t <= 4) return 'B';
    return 'C';
  }

  function buildPrintStyles(opts) {
    const paper = opts.paper === 'F4' ? '215mm 330mm' : 'A4 portrait';
    const mt = opts.mt ?? 12, mr = opts.mr ?? 12, mb = opts.mb ?? 12, ml = opts.ml ?? 15;
    return `
      @page { size: ${paper}; margin: ${mt}mm ${mr}mm ${mb}mm ${ml}mm; }
      * { box-sizing: border-box; }
      body { font-family: Arial, "Segoe UI", sans-serif; font-size: 10.5pt; color: #000; margin: 0; padding: 0; }
      .no-print { background: #5c0000; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; z-index: 99; }
      .no-print button { background: #fff; color: #5c0000; border: none; padding: 7px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px; }
      .page-sheet { page-break-after: always; padding: 6px 2px; position: relative; }
      .page-sheet:last-child { page-break-after: auto; }
      h1,h2,h3,h4 { margin: 0; }
      table { border-collapse: collapse; width: 100%; }
      .tbl-border th, .tbl-border td { border: 1px solid #000; padding: 5px 7px; vertical-align: top; }
      .tbl-border th { background: #f2f2f2; text-align: center; font-weight: bold; }
      .tbl-meta td { padding: 2px 4px; vertical-align: top; font-size: 10pt; }
      .text-center { text-align: center; }
      .text-right { text-align: right; }
      .fw-bold { font-weight: bold; }
      .sec-title { font-weight: bold; font-size: 10.5pt; margin: 12px 0 5px; }
      .box-outline { border: 1px solid #000; padding: 8px 10px; min-height: 46px; }
      .ttd-img { max-height: 62px; max-width: 155px; object-fit: contain; display: block; margin: 2px auto; }
      .cover-wrap { border: 3px double #000; padding: 36px 28px; min-height: 255mm; display: flex; flex-direction: column; justify-content: space-between; text-align: center; }
      .cover-box { border: 1.5px solid #000; padding: 10px 14px; width: 75%; margin: 8px auto; font-weight: bold; font-size: 12pt; }
      .foto-box { width: 30mm; height: 40mm; border: 1px solid #000; display: flex; align-items: center; justify-content: center; overflow: hidden; margin: 0 auto; font-size: 9pt; color: #666; }
      .foto-box img { width: 100%; height: 100%; object-fit: cover; }
      .page-num { text-align: right; font-size: 8.5pt; color: #333; margin-top: 8px; }
      @media print {
        .no-print { display: none !important; }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    `;
  }

  function openPrintWindow(title, bodyHtml, opts) {
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) {
      alert('Popup cetak diblokir browser. Izinkan popup untuk localhost agar bisa mencetak PDF.');
      return;
    }
    win.document.open();
    win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>${buildPrintStyles(opts)}</style></head><body>
      <div class="no-print">
        <div><strong>Pratinjau Cetak:</strong> ${esc(title)} — Gunakan "Save as PDF" pada dialog cetak untuk menyimpan file PDF.</div>
        <div><button onclick="window.print()">Cetak / Simpan PDF</button></div>
      </div>
      ${bodyHtml}
    </body></html>`);
    win.document.close();
  }

  function renderPelengkap(data, opts) {
    const sk = data.sekolah || {};
    const tgl = formatTanggalIndo(sk.tanggal_rapor);
    const useTTD = opts.useTTD !== false;
    let html = '';

    for (const item of data.items) {
      const s = item.siswa;
      // Halaman 1: Sampul
      html += `
        <div class="page-sheet">
          <div class="cover-wrap">
            <div>
              ${sk.logo_pemda ? `<img src="${sk.logo_pemda}" style="height:85px;margin-bottom:10px;">` : ''}
              ${sk.logo_sekolah ? `<img src="${sk.logo_sekolah}" style="height:85px;margin-bottom:10px;margin-left:12px;">` : ''}
              <h2 style="font-size:17pt;margin-top:16px;letter-spacing:.5px;">RAPOR</h2>
              <h3 style="font-size:14pt;margin-top:6px;">PESERTA DIDIK</h3>
              <h3 style="font-size:13pt;margin-top:4px;">SEKOLAH DASAR (SD)</h3>
            </div>
            <div>
              <div style="font-size:11pt;margin-bottom:6px;">Nama Peserta Didik:</div>
              <div class="cover-box">${esc(s.nama_siswa)}</div>
              <div style="font-size:11pt;margin-top:18px;margin-bottom:6px;">NISN / NIS:</div>
              <div class="cover-box">${esc(s.nisn)} ${s.nis ? '/ ' + esc(s.nis) : ''}</div>
            </div>
            <div>
              <div class="fw-bold" style="font-size:12.5pt;">${esc(sk.nama_sekolah)}</div>
              <div style="font-size:10pt;margin-top:4px;">${esc(sk.alamat)} ${esc(sk.desa)} ${esc(sk.kecamatan)}</div>
              <div style="font-size:10pt;">${esc(sk.kabupaten)} - ${esc(sk.provinsi)}</div>
              <div class="fw-bold" style="font-size:11pt;margin-top:22px;">KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH<br>REPUBLIK INDONESIA</div>
            </div>
          </div>
        </div>
      `;

      // Halaman 2: Biodata Siswa & Sekolah
      html += `
        <div class="page-sheet">
          <h3 class="text-center" style="font-size:13pt;margin-bottom:14px;text-decoration:underline;">IDENTITAS PESERTA DIDIK</h3>
          <table class="tbl-meta" style="margin-bottom:14px;">
            <tr><td style="width:34%;">1. Nama Peserta Didik</td><td style="width:3%;">:</td><td class="fw-bold">${esc(s.nama_siswa)}</td></tr>
            <tr><td>2. NISN / NIS</td><td>:</td><td>${esc(s.nisn)} / ${esc(s.nis || '-')}</td></tr>
            <tr><td>3. Tempat, Tanggal Lahir</td><td>:</td><td>${esc(s.tempat_lahir || '-')}, ${esc(formatTanggalIndo(s.tanggal_lahir))}</td></tr>
            <tr><td>4. Jenis Kelamin</td><td>:</td><td>${s.jk === 'P' ? 'Perempuan' : (s.jk === 'L' ? 'Laki-laki' : esc(s.jk || '-'))}</td></tr>
            <tr><td>5. Agama</td><td>:</td><td>${esc(s.agama || '-')}</td></tr>
            <tr><td>6. Status dalam Keluarga</td><td>:</td><td>${esc(s.status_keluarga || 'Anak Kandung')}</td></tr>
            <tr><td>7. Anak ke-</td><td>:</td><td>${esc(s.anak_ke || '-')}</td></tr>
            <tr><td>8. Alamat Peserta Didik</td><td>:</td><td>${esc(s.alamat_siswa || '-')}</td></tr>
            <tr><td>9. Sekolah Asal (TK/PAUD)</td><td>:</td><td>${esc(s.asal_sekolah || '-')}</td></tr>
            <tr><td>10. Kelas / Rombel</td><td>:</td><td>${esc(s.rombel || '-')} (Tingkat ${esc(s.tingkat)})</td></tr>
            <tr><td colspan="3" class="fw-bold" style="padding-top:10px;">11. Nama Orang Tua</td></tr>
            <tr><td style="padding-left:20px;">a. Ayah</td><td>:</td><td>${esc(s.nama_ayah || '-')}</td></tr>
            <tr><td style="padding-left:20px;">b. Ibu</td><td>:</td><td>${esc(s.nama_ibu || '-')}</td></tr>
            <tr><td colspan="3" class="fw-bold" style="padding-top:8px;">12. Pekerjaan Orang Tua</td></tr>
            <tr><td style="padding-left:20px;">a. Ayah</td><td>:</td><td>${esc(s.pekerjaan_ayah || '-')}</td></tr>
            <tr><td style="padding-left:20px;">b. Ibu</td><td>:</td><td>${esc(s.pekerjaan_ibu || '-')}</td></tr>
          </table>

          <table style="margin-top:26px;">
            <tr>
              <td style="width:45%;text-align:center;vertical-align:top;">
                <div class="foto-box">
                  ${s.foto_siswa ? `<img src="${s.foto_siswa}">` : 'Pas Foto<br>3 x 4'}
                </div>
              </td>
              <td style="width:55%;vertical-align:top;">
                <div>${esc(sk.tempat_rapor || sk.kabupaten || '................')}, ${esc(tgl)}</div>
                <div>${esc(sk.label_ks || 'Kepala Sekolah')},</div>
                <div style="height:68px;display:flex;align-items:center;">
                  ${useTTD && sk.ttd_ks ? `<img src="${sk.ttd_ks}" class="ttd-img" style="margin:0;">` : ''}
                </div>
                <div class="fw-bold" style="text-decoration:underline;">${esc(sk.nama_ks || '....................................')}</div>
                <div>${esc(sk.label_nip || 'NIP.')} ${esc(sk.nip_ks || '-')}</div>
              </td>
            </tr>
          </table>
        </div>
      `;
    }

    openPrintWindow('Pelengkap Rapor SD', html, opts);
  }

  function renderRaporPPA2025(data, opts) {
    const sk = data.sekolah || {};
    const sem = data.semester_info || {};
    const walas = data.walas || {};
    const tgl = formatTanggalIndo(sk.tanggal_rapor);
    const useTTD = opts.useTTD !== false;
    const startPage = Math.max(1, Number(opts.startPage) || 1);
    const isGenap = String(sem.kode_semester || '').endsWith('2');
    const semLabel = isGenap ? '2 (Genap)' : '1 (Ganjil)';
    const thnAjar = (sem.nama_semester || '').split(' ')[0] || '2025/2026';

    let html = '';
    for (const item of data.items) {
      const s = item.siswa;
      const w = item.walas_data || {};
      const fase = getFase(s.tingkat);

      // Susun baris tabel intrakurikuler (dukung kelompok jika digunakan)
      let mapelRows = '';
      let lastGroup = '';
      item.nilai.forEach((n, idx) => {
        const grp = (n.kelompok && n.kelompok !== 'Tanpa Kelompok') ? n.kelompok : '';
        if (grp && grp !== lastGroup) {
          mapelRows += `<tr><td colspan="4" class="fw-bold" style="background:#f8f8f8;">${esc(grp)}</td></tr>`;
          lastGroup = grp;
        }
        const nilaiTxt = n.nilai_akhir !== '' && n.nilai_akhir !== null ? Math.round(Number(n.nilai_akhir)) : '-';
        mapelRows += `
          <tr>
            <td class="text-center" style="width:6%;">${idx + 1}</td>
            <td style="width:28%;">${esc(n.nama_mapel)}</td>
            <td class="text-center fw-bold" style="width:11%;">${nilaiTxt}</td>
            <td style="width:55%;font-size:9.3pt;text-align:justify;">${esc(n.deskripsi_rapor || '-')}</td>
          </tr>
        `;
      });

      // Bagian Kokurikuler (Format 2025/2026)
      let kokuHtml = '';
      if (item.kokurikuler && item.kokurikuler.length > 0) {
        const kokuRows = item.kokurikuler.map((k, idx) => `
          <tr>
            <td class="text-center" style="width:6%;">${idx + 1}</td>
            <td style="width:28%;"><strong>${esc(k.nama_kegiatan)}</strong><br><span style="font-size:8.8pt;color:#333;">Tema: ${esc(k.tema)}</span></td>
            <td style="width:66%;font-size:9.3pt;text-align:justify;">${esc(k.deskripsi || '-')}</td>
          </tr>
        `).join('');
        kokuHtml = `
          <div class="sec-title">Kokurikuler</div>
          <table class="tbl-border">
            <thead><tr><th>No</th><th>Kegiatan Kokurikuler</th><th>Capaian Dimensi Profil Lulusan</th></tr></thead>
            <tbody>${kokuRows}</tbody>
          </table>
        `;
      } else {
        kokuHtml = `
          <div class="sec-title">Kokurikuler</div>
          <div class="box-outline" style="font-size:9.5pt;">-</div>
        `;
      }

      // Ekstrakurikuler
      const ekskulList = Array.isArray(w.ekskul) ? w.ekskul.filter(e => e && e.nama) : [];
      const ekskulRows = ekskulList.length > 0
        ? ekskulList.map((e, i) => `<tr><td class="text-center" style="width:6%;">${i+1}</td><td style="width:28%;">${esc(e.nama)}</td><td class="text-center" style="width:14%;">${esc(e.predikat || '-')}</td><td style="width:52%;font-size:9.3pt;">${esc(e.keterangan || '-')}</td></tr>`).join('')
        : `<tr><td class="text-center">1</td><td>-</td><td class="text-center">-</td><td>-</td></tr>`;

      // Keputusan Kenaikan Kelas (semester genap)
      const kenaikanHtml = (isGenap || w.status_kenaikan) ? `
        <div class="sec-title">Keputusan</div>
        <div class="box-outline" style="min-height:36px;">
          Berdasarkan pencapaian seluruh kompetensi pada semester ganjil dan genap, peserta didik ditetapkan:
          <strong style="margin-left:6px;">${esc(w.status_kenaikan || 'Naik ke kelas berikutnya')}</strong>
        </div>
      ` : '';

      html += `
        <div class="page-sheet">
          <h3 class="text-center" style="font-size:12.5pt;margin-bottom:10px;">LAPORAN HASIL BELAJAR (RAPOR)</h3>
          <table class="tbl-meta" style="margin-bottom:10px;border-bottom:1.5px solid #000;padding-bottom:6px;">
            <tr>
              <td style="width:17%;">Nama Murid</td><td style="width:2%;">:</td><td style="width:36%;" class="fw-bold">${esc(s.nama_siswa)}</td>
              <td style="width:16%;">Kelas</td><td style="width:2%;">:</td><td style="width:27%;">${esc(s.rombel)}</td>
            </tr>
            <tr>
              <td>NISN / NIS</td><td>:</td><td>${esc(s.nisn)} / ${esc(s.nis || '-')}</td>
              <td>Fase</td><td>:</td><td>Fase ${fase}</td>
            </tr>
            <tr>
              <td>Sekolah</td><td>:</td><td>${esc(sk.nama_sekolah)}</td>
              <td>Semester</td><td>:</td><td>${semLabel}</td>
            </tr>
            <tr>
              <td>Alamat</td><td>:</td><td>${esc(sk.alamat || '-')}</td>
              <td>Tahun Pelajaran</td><td>:</td><td>${esc(thnAjar)}</td>
            </tr>
          </table>

          <table class="tbl-border">
            <thead>
              <tr>
                <th>No</th>
                <th>Mata Pelajaran</th>
                <th>Nilai Akhir</th>
                <th>Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody>${mapelRows || '<tr><td colspan="4" class="text-center">Belum ada mata pelajaran terpetakan.</td></tr>'}</tbody>
          </table>

          ${kokuHtml}

          <div class="sec-title">Ekstrakurikuler</div>
          <table class="tbl-border">
            <thead><tr><th>No</th><th>Kegiatan Ekstrakurikuler</th><th>Predikat</th><th>Keterangan</th></tr></thead>
            <tbody>${ekskulRows}</tbody>
          </table>

          <table style="margin-top:12px;">
            <tr>
              <td style="width:38%;vertical-align:top;padding-right:10px;">
                <div class="sec-title" style="margin-top:0;">Ketidakhadiran</div>
                <table class="tbl-border">
                  <tr><td>Sakit</td><td class="text-center" style="width:38%;">${Number(w.sakit || 0)} hari</td></tr>
                  <tr><td>Izin</td><td class="text-center">${Number(w.izin || 0)} hari</td></tr>
                  <tr><td>Tanpa Keterangan</td><td class="text-center">${Number(w.alpa || 0)} hari</td></tr>
                </table>
              </td>
              <td style="width:62%;vertical-align:top;">
                <div class="sec-title" style="margin-top:0;">Catatan Wali Kelas</div>
                <div class="box-outline" style="min-height:76px;font-size:9.5pt;">${esc(w.catatan_walas || '-')}</div>
              </td>
            </tr>
          </table>

          ${kenaikanHtml}

          <table style="margin-top:20px;page-break-inside:avoid;">
            <tr>
              <td style="width:34%;text-align:center;vertical-align:top;">
                <div>Mengetahui,</div>
                <div>Orang Tua/Wali</div>
                <div style="height:64px;"></div>
                <div>(........................................)</div>
              </td>
              <td style="width:32%;"></td>
              <td style="width:34%;text-align:center;vertical-align:top;">
                <div>${esc(sk.tempat_rapor || sk.kabupaten || '................')}, ${esc(tgl)}</div>
                <div>Wali Kelas</div>
                <div style="height:64px;display:flex;align-items:center;justify-content:center;">
                  ${useTTD && walas.ttd_walas ? `<img src="${walas.ttd_walas}" class="ttd-img">` : ''}
                </div>
                <div class="fw-bold" style="text-decoration:underline;">${esc(walas.nama_full || '....................................')}</div>
                <div>${esc(sk.label_nip || 'NIP.')} ${esc(walas.nip_niy || '-')}</div>
              </td>
            </tr>
            <tr>
              <td colspan="3" style="text-align:center;padding-top:14px;">
                <div>Mengetahui,</div>
                <div>${esc(sk.label_ks || 'Kepala Sekolah')}</div>
                <div style="height:64px;display:flex;align-items:center;justify-content:center;">
                  ${useTTD && sk.ttd_ks ? `<img src="${sk.ttd_ks}" class="ttd-img">` : ''}
                </div>
                <div class="fw-bold" style="text-decoration:underline;">${esc(sk.nama_ks || '....................................')}</div>
                <div>${esc(sk.label_nip || 'NIP.')} ${esc(sk.nip_ks || '-')}</div>
              </td>
            </tr>
          </table>
          <div class="page-num">${esc(s.nama_siswa)} - ${esc(s.rombel)} | Hal. ${startPage}</div>
        </div>
      `;
    }

    openPrintWindow('Rapor Hasil Belajar SD (PPA 2025)', html, opts);
  }

  function renderTranskripIjazah(data, opts) {
    const sk = data.sekolah || {};
    const useTTD = opts.useTTD !== false;
    const dec = opts.decimals ?? 2;
    let html = '';

    for (const item of data.items) {
      const s = item.siswa;
      const transMapels = item.nilai.filter(n => n.masuk_transkrip == 1);
      let sum = 0, cnt = 0;
      const rowsHtml = transMapels.map((m, idx) => {
        const hasVal = m.nilai_transkrip !== '' && m.nilai_transkrip !== null && !isNaN(Number(m.nilai_transkrip));
        if (hasVal) { sum += Number(m.nilai_transkrip); cnt++; }
        return `
          <tr>
            <td class="text-center" style="width:8%;">${idx + 1}</td>
            <td style="width:72%;">${esc(m.nama_mapel)}</td>
            <td class="text-center fw-bold" style="width:20%;">${hasVal ? Number(m.nilai_transkrip).toFixed(dec) : '-'}</td>
          </tr>
        `;
      }).join('');
      const avg = cnt > 0 ? (sum / cnt).toFixed(dec) : '-';

      const kopHtml = sk.kop_sekolah
        ? `<div class="text-center" style="margin-bottom:8px;"><img src="${sk.kop_sekolah}" style="max-width:100%;max-height:110px;object-fit:contain;"></div>`
        : `<div class="text-center" style="border-bottom:3px double #000;padding-bottom:8px;margin-bottom:12px;">
             <div style="font-size:11pt;font-weight:bold;">PEMERINTAH ${esc((sk.kabupaten || 'KABUPATEN/KOTA').toUpperCase())}</div>
             <div style="font-size:14pt;font-weight:bold;">${esc((sk.nama_sekolah || '').toUpperCase())}</div>
             <div style="font-size:9pt;">${esc(sk.alamat)} ${esc(sk.desa)} ${esc(sk.kecamatan)} ${esc(sk.kabupaten)} ${esc(sk.kode_pos)}</div>
           </div>`;

      html += `
        <div class="page-sheet">
          ${kopHtml}
          <div class="text-center" style="margin:10px 0 14px;">
            <h3 style="font-size:13pt;text-decoration:underline;">TRANSKRIP NILAI</h3>
            <div style="font-size:10pt;margin-top:3px;">Nomor: ${esc(s.no_transkrip || '........................................')}</div>
          </div>

          <table class="tbl-meta" style="margin-bottom:12px;">
            <tr><td style="width:32%;">Satuan Pendidikan</td><td style="width:3%;">:</td><td class="fw-bold">${esc(sk.nama_sekolah)}</td></tr>
            <tr><td>Nomor Pokok Sekolah Nasional</td><td>:</td><td>${esc(sk.npsn || '-')}</td></tr>
            <tr><td>Nama Lengkap</td><td>:</td><td class="fw-bold">${esc(s.nama_siswa)}</td></tr>
            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>${esc(s.tempat_lahir || '-')}, ${esc(formatTanggalIndo(s.tanggal_lahir))}</td></tr>
            <tr><td>Nomor Induk Siswa Nasional</td><td>:</td><td>${esc(s.nisn)}</td></tr>
            <tr><td>Nomor Ijazah Nasional</td><td>:</td><td class="fw-bold">${esc(s.no_ijazah || '-')}</td></tr>
            <tr><td>Tanggal Kelulusan</td><td>:</td><td>${esc(formatTanggalIndo(s.tanggal_lulus))}</td></tr>
          </table>

          <table class="tbl-border">
            <thead>
              <tr><th>No</th><th>Mata Pelajaran</th><th>Nilai</th></tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr style="background:#f5f5f5;">
                <td colspan="2" class="text-center fw-bold">Rata-Rata</td>
                <td class="text-center fw-bold">${avg}</td>
              </tr>
            </tbody>
          </table>

          <table style="margin-top:26px;">
            <tr>
              <td style="width:55%;"></td>
              <td style="width:45%;text-align:center;">
                <div>${esc(sk.tempat_rapor || sk.kabupaten || '................')}, ${esc(formatTanggalIndo(s.tanggal_lulus || sk.tanggal_rapor))}</div>
                <div>${esc(sk.label_ks || 'Kepala Sekolah')},</div>
                <div style="height:68px;display:flex;align-items:center;justify-content:center;">
                  ${useTTD && sk.ttd_ks ? `<img src="${sk.ttd_ks}" class="ttd-img">` : ''}
                </div>
                <div class="fw-bold" style="text-decoration:underline;">${esc(sk.nama_ks || '....................................')}</div>
                <div>${esc(sk.label_nip || 'NIP.')} ${esc(sk.nip_ks || '-')}</div>
              </td>
            </tr>
          </table>
        </div>
      `;
    }

    openPrintWindow('Transkrip Nilai Ijazah SD', html, opts);
  }

  global.RaporPrinter = { renderPelengkap, renderRaporPPA2025, renderTranskripIjazah };
})(window);
