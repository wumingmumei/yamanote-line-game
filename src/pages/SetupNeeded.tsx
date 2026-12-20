interface SetupNeededProps {
  title?: string
  message?: string
}

export function SetupNeeded({ title, message }: SetupNeededProps) {
  const isConfigMissing = !title

  return (
    <div className="flex min-h-svh items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-2xl">
        <div className="mb-5 flex items-center gap-3 text-paper">
          <span className="station-badge h-11 w-11 bg-line text-sm text-ink">
            JY
          </span>
          <div>
            <p className="text-xl font-black leading-none">山手线游戏</p>
            <p className="eyebrow mt-1 text-paper-3">YAMANOTE LINE GAME</p>
          </div>
        </div>

        <div className="sign-panel p-5 sm:p-7">
          <p className="eyebrow">
            {isConfigMissing ? 'SETUP REQUIRED' : 'CONNECTION ERROR'}
          </p>
          <h1 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
            {title ?? '先连接你的 Supabase 项目'}
          </h1>

          {message && (
            <p className="mt-3 rounded-lg border-2 border-signal bg-[#fde8e6] px-3 py-2.5 text-sm font-semibold text-[#7c1b15]">
              {message}
            </p>
          )}

          {isConfigMissing && (
            <>
              <p className="mt-3 text-sm leading-relaxed text-moss">
                这个游戏的所有规则、房间和答案库都运行在 Supabase 服务端。
                请按下面的步骤完成一次性配置，刷新页面后即可创建房间。
              </p>

              <ol className="mt-5 flex flex-col gap-3 text-sm leading-relaxed text-ink">
                <li className="flex gap-3">
                  <span className="station-badge h-7 w-7 shrink-0 bg-line text-xs">
                    1
                  </span>
                  <span>
                    在{' '}
                    <a
                      className="font-bold underline decoration-2 underline-offset-2"
                      href="https://supabase.com/dashboard"
                      target="_blank"
                      rel="noreferrer"
                    >
                      supabase.com
                    </a>{' '}
                    创建一个新项目。
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="station-badge h-7 w-7 shrink-0 bg-line text-xs">
                    2
                  </span>
                  <span>
                    打开 <strong>SQL Editor</strong>，按顺序执行仓库里{' '}
                    <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-xs">
                      supabase/migrations/0001…0009
                    </code>{' '}
                    的全部脚本，再执行{' '}
                    <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-xs">
                      supabase/seed.sql
                    </code>
                    。
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="station-badge h-7 w-7 shrink-0 bg-line text-xs">
                    3
                  </span>
                  <span>
                    在 <strong>Authentication → Providers</strong> 中开启{' '}
                    <strong>Anonymous Sign-Ins</strong>（匿名登录）。
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="station-badge h-7 w-7 shrink-0 bg-line text-xs">
                    4
                  </span>
                  <span>
                    在项目根目录创建{' '}
                    <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-xs">
                      .env.local
                    </code>
                    ，填入{' '}
                    <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-xs">
                      VITE_SUPABASE_URL
                    </code>{' '}
                    与{' '}
                    <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-xs">
                      VITE_SUPABASE_ANON_KEY
                    </code>
                    （只使用公开 anon key，绝不要填 service role key）。
                  </span>
                </li>
              </ol>

              <button
                type="button"
                className="btn btn-primary mt-6 w-full"
                onClick={() => window.location.reload()}
              >
                配置完成后刷新页面
              </button>
            </>
          )}

          {!isConfigMissing && (
            <button
              type="button"
              className="btn btn-primary mt-6 w-full"
              onClick={() => window.location.reload()}
            >
              重试
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
