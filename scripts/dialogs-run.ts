/**
 * Asks the assistant a list of questions and saves every answer in full as markdown,
 * so a model check can be read and compared later (spec 021).
 *
 *   pnpm dialogs:run --questions data/dialogs/questions.txt --out data/dialogs/2026-12-17-run.md
 *   pnpm dialogs:run --url https://host/v1 --key <client key> --br <br> --questions ... --out ...
 *
 * Questions: one per line, empty lines and lines starting with "#" are skipped.
 * Defaults: --url http://127.0.0.1:$PORT/v1 (Node resolves localhost to ::1 first, the server listens on IPv4), --key $DIALOGS_API_KEY, --rn $DEFAULT_RN,
 * --br Tyumen, --target WEB, --delay 6500 ms between questions: the API lets one key ask
 * THROTTLE_COSTLY_LIMIT (10) questions a minute.
 */
import * as dotenv from 'dotenv';
import { readFileSync, writeFileSync } from 'fs';
import { request as httpRequest } from 'http';
import { request as httpsRequest } from 'https';
import { resolve } from 'path';

dotenv.config({
  path: resolve(__dirname, '..', process.env.NODE_ENV === 'test' ? '.env.test' : '.env'),
});

const TYUMEN_BR = 'E3AFD1AC-4D3D-EA11-A958-8B023DE8EF69';

interface Card {
  name: string;
  price: number;
  currency?: string;
  reason?: string;
}

interface Answer {
  reply_text?: string;
  cards?: Card[];
  quick_replies?: string[];
  actions?: Array<{ type: string; url?: string; title?: string }>;
  fallback_used?: boolean;
}

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function required(name: string, value: string | undefined): string {
  if (!value) {
    console.error(`--${name} is required`);
    process.exit(1);
  }
  return value;
}

/**
 * A fresh connection per question. Global `fetch` reuses one keep-alive socket, and on Windows
 * each answer then reached the script about a minute after the server had sent it.
 */
function post(url: string, key: string, body: unknown): Promise<{ status: number; text: string }> {
  const payload = JSON.stringify(body);
  const send = url.startsWith('https:') ? httpsRequest : httpRequest;
  return new Promise((resolveResponse, reject) => {
    const req = send(
      url,
      {
        method: 'POST',
        agent: false,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'x-api-key': key,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolveResponse({
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString('utf8'),
          }),
        );
        res.on('error', reject);
      },
    );
    req.setTimeout(120_000, () => req.destroy(new Error('no answer in 120 s')));
    req.on('error', reject);
    req.end(payload);
  });
}

function price(card: Card): string {
  return `${card.price} ${!card.currency || card.currency === 'RUB' ? '₽' : card.currency}`;
}

function render(question: string, answer: Answer | null, seconds: number, error?: string): string {
  const lines = [`### ${question}`, ''];
  if (!answer) {
    lines.push(`Ошибка: ${error}`, '');
  } else {
    lines.push(answer.reply_text ?? '', '');
    for (const card of answer.cards ?? []) {
      lines.push(`- ${card.name} — ${price(card)}${card.reason ? ` (${card.reason})` : ''}`);
    }
    if (answer.cards?.length) lines.push('');
    if (answer.quick_replies?.length) {
      lines.push(`Быстрые ответы: ${answer.quick_replies.join(' · ')}`, '');
    }
    const links = (answer.actions ?? []).filter((a) => a.type === 'open_url' && a.url);
    for (const link of links) lines.push(`Ссылка: [${link.title ?? link.url}](${link.url})`);
    if (links.length) lines.push('');
    if (answer.fallback_used) lines.push('Запасной ответ: да', '');
  }
  lines.push(`Время: ${seconds.toFixed(1)} с`, '');
  return lines.join('\n');
}

async function main() {
  const url = arg('url', `http://127.0.0.1:${process.env.PORT ?? 3000}/v1`)!.replace(/\/$/, '');
  const key = required('key', arg('key', process.env.DIALOGS_API_KEY));
  const rn = required('rn', arg('rn', process.env.DEFAULT_RN));
  const br = arg('br', TYUMEN_BR)!;
  const target = arg('target', 'WEB')!;
  const out = required('out', arg('out'));
  const delayMs = Number(arg('delay', '6500'));
  const questions = readFileSync(required('questions', arg('questions')), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const model = process.env.LLM_MODEL ?? 'неизвестна';
  const sections = [
    `# Прогон вопросов ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    `Адрес: ${url}. Модель в локальном .env: \`${model}\` (на сервере может быть другой). ` +
      `Вопросов: ${questions.length}, каждый задан отдельно, без истории.`,
    '',
  ];

  for (const [index, question] of questions.entries()) {
    if (index > 0 && delayMs > 0) await new Promise((done) => setTimeout(done, delayMs));
    const start = Date.now();
    let answer: Answer | null = null;
    let error: string | undefined;
    try {
      const response = await post(`${url}/assistant/product-answer`, key, {
        rn,
        br,
        target,
        user_message: question,
      });
      if (response.status >= 200 && response.status < 300)
        answer = JSON.parse(response.text) as Answer;
      else error = `HTTP ${response.status} ${response.text}`;
    } catch (err) {
      error = String(err);
    }
    const seconds = (Date.now() - start) / 1000;
    sections.push(render(`${index + 1}. ${question}`, answer, seconds, error));
    console.log(`${index + 1}/${questions.length} ${seconds.toFixed(1)} s ${error ?? ''}`);
    // Written after every answer: a run stopped halfway still leaves full answers behind.
    writeFileSync(out, sections.join('\n'));
  }
  console.log(`Saved ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
