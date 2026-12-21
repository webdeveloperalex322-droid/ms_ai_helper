import { describe, expect, it } from 'vitest';
import { dateFromFileName, parseExtractArgs, parseImportArgs } from '../cli-options';

const UUID = 'a79c5050-1ee7-11eb-9b6e-05b5fc40df2a';

describe('parseExtractArgs', () => {
  it('reads the date from the file name', () => {
    const r = parseExtractArgs(['Информация СМ РФ 17.01.2024.pdf', '--out', 'x.json']);
    expect(r).toMatchObject({ kind: 'options', options: { date: '2024-01-17', fromUrl: null } });
    expect(dateFromFileName('consumer-info-2024-01-17.pdf')).toBe('2024-01-17');
  });

  it('fails without a date in the name and without --date', () => {
    expect(parseExtractArgs(['menu.pdf', '--out', 'x.json'])).toMatchObject({ kind: 'error' });
    expect(parseExtractArgs(['menu.pdf', '--out', 'x.json', '--date', '2024-01-17'])).toMatchObject(
      {
        kind: 'options',
      },
    );
    expect(parseExtractArgs(['menu.pdf', '--out', 'x.json', '--date', '17.01.2024'])).toMatchObject(
      {
        kind: 'error',
      },
    );
  });

  it('takes --from-url instead of a file, and uses it as the source link', () => {
    const r = parseExtractArgs(['--from-url', 'https://disk.yandex.ru/i/abc', '--out', 'x.json']);
    expect(r).toMatchObject({
      kind: 'options',
      options: {
        pdfPath: null,
        fromUrl: 'https://disk.yandex.ru/i/abc',
        sourceUrl: 'https://disk.yandex.ru/i/abc',
      },
    });
    expect(parseExtractArgs(['a.pdf', '--from-url', 'u', '--out', 'x'])).toMatchObject({
      kind: 'error',
    });
  });

  it('requires --out', () => {
    expect(parseExtractArgs(['a 17.01.2024.pdf'])).toMatchObject({ kind: 'error' });
  });
});

describe('parseImportArgs', () => {
  it('reads flags and defaults', () => {
    expect(parseImportArgs(['snap.json'])).toEqual({
      kind: 'options',
      options: {
        snapshotPath: 'snap.json',
        rn: null,
        br: null,
        aliasesPath: null,
        dryRun: false,
        force: false,
      },
    });
    expect(
      parseImportArgs([
        'snap.json',
        `--rn=${UUID}`,
        '--br',
        UUID,
        '--aliases',
        'a.json',
        '--dry-run',
        '--force',
      ]),
    ).toMatchObject({
      options: { rn: UUID, br: UUID, aliasesPath: 'a.json', dryRun: true, force: true },
    });
  });

  it('rejects a bad uuid, a missing file and unknown flags', () => {
    expect(parseImportArgs(['snap.json', '--rn', 'x'])).toMatchObject({ kind: 'error' });
    expect(parseImportArgs([])).toMatchObject({ kind: 'error' });
    expect(parseImportArgs(['snap.json', '--fast'])).toMatchObject({ kind: 'error' });
  });

  it('shows help', () => {
    expect(parseImportArgs(['--help'])).toEqual({ kind: 'help' });
  });
});
