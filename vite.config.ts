import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  /*
    dev サーバの配信範囲を絞る（多層防御）。

    Vite の dev サーバはプロジェクトルート全体を静的配信するため、
    `--host` を付けて起動すると `docs/slides/*.pdf`（講義スライド＝第三者著作物）が
    会場 LAN から誰でも取得できてしまう。`.gitignore` はリポジトリ経路しか守らず、
    HTTP 配信経路には効かない。

    運用としては **本番投影は `npm run build && npm run preview`** を使う
    （preview は dist/ のみを配信するので、この経路自体が存在しない）。
    ここの設定は「うっかり --host した」場合の保険。
  */
  server: {
    // 明示的に localhost のみ。CLI の --host は依然として優先されるので運用と併用する
    host: false,
    fs: {
      deny: [
        'docs/**',
        '**/*.pdf',
        // 設計文書やエージェント定義まで配信する必要はない
        '.claude/**',
        'CLAUDE.md',
        'AGENTS.md',
        'ROADMAP.md',
      ],
    },
  },
})
