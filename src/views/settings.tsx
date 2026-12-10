"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Page, PageHeader, Panel, Segmented } from "@/components/md/blocks";
import { Switch } from "@/components/ui/switch";
import { type Density, type MotionPref, usePreferences } from "@/lib/preferences";
import { useCompetitions, useSources } from "@/lib/queries";
import { type ThemePref, useTheme } from "@/lib/theme";
import { fmtNumericDate } from "@/lib/format";
import { cn } from "cn";
import { DATA_SOURCE } from "@/lib/data";

function Setting({ title, hint, children, htmlFor }: { title: string; hint?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-[14px] font-medium text-ink">
            {title}
          </label>
        ) : (
          <p className="text-[14px] font-medium text-ink">{title}</p>
        )}
        {hint && <p className="mt-0.5 text-[12.5px] leading-5 text-subtle">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

const THEMES: { value: ThemePref; label: React.ReactNode }[] = [
  { value: "light", label: <span className="flex items-center gap-1.5"><Sun className="size-3.5" />Claro</span> },
  { value: "dark", label: <span className="flex items-center gap-1.5"><Moon className="size-3.5" />Escuro</span> },
  { value: "system", label: <span className="flex items-center gap-1.5"><Monitor className="size-3.5" />Automático</span> },
];

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { prefs, update, toggle, hydrated } = usePreferences();
  const comps = useCompetitions();
  const sources = useSources();

  return (
    <Page>
      <PageHeader title="Configurações" description="Preferências salvas neste navegador. Nada é enviado para servidores." />

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <Panel title="Aparência">
            <div className="divide-y divide-rule">
              <Setting title="Tema" hint="Automático segue o tema do sistema operacional.">
                <Segmented label="Tema" value={theme} onChange={(t) => setTheme(t)} options={THEMES} />
              </Setting>
              <Setting title="Animações" hint="Sistema respeita a opção de reduzir movimento do seu dispositivo.">
                <Segmented<MotionPref>
                  label="Animações"
                  value={prefs.motion}
                  onChange={(v) => update({ motion: v })}
                  options={[
                    { value: "system", label: "Sistema" },
                    { value: "full", label: "Completas" },
                    { value: "reduced", label: "Reduzidas" },
                  ]}
                />
              </Setting>
              <Setting title="Densidade" hint="Compacta mostra mais linhas por tela.">
                <Segmented<Density>
                  label="Densidade"
                  value={prefs.density}
                  onChange={(v) => update({ density: v })}
                  options={[
                    { value: "comfortable", label: "Confortável" },
                    { value: "compact", label: "Compacta" },
                  ]}
                />
              </Setting>
            </div>
          </Panel>

          <Panel title="Exibição de dados">
            <div className="divide-y divide-rule">
              <Setting htmlFor="pref-xg" title="Mostrar xG" hint="Gols esperados aparecem só nas competições que têm esse dado.">
                <Switch id="pref-xg" checked={prefs.showXg} onCheckedChange={(v) => update({ showXg: v })} />
              </Setting>
              <Setting htmlFor="pref-prob" title="Mostrar probabilidades nas listas" hint="Barra de vitória, empate e derrota nas listas de jogos.">
                <Switch id="pref-prob" checked={prefs.showProbabilities} onCheckedChange={(v) => update({ showProbabilities: v })} />
              </Setting>
            </div>
          </Panel>

          <Panel title="Competições favoritas" aside="aparecem primeiro nas listas">
            <ul className="grid gap-2 sm:grid-cols-2">
              {comps.data?.map((c) => {
                const on = hydrated && prefs.favoriteCompetitions.includes(c.id);
                return (
                  <li key={c.id}>
                    <label className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2.5 transition-colors", on ? "border-control bg-active" : "border-rule hover:border-control")}>
                      <span>
                        <span className="block text-[13.5px] font-medium text-ink">{c.name}</span>
                        <span className="block text-xs text-faint">{c.country}</span>
                      </span>
                      <Switch checked={on} onCheckedChange={() => toggle("favoriteCompetitions", c.id)} aria-label={`${c.name} favorita`} />
                    </label>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title="Dados locais">
            <Setting title="Limpar favoritos" hint="Remove clubes, jogos e competições favoritos deste navegador.">
              <button
                type="button"
                onClick={() => {
                  const before = { favoriteTeams: prefs.favoriteTeams, favoriteMatches: prefs.favoriteMatches, favoriteCompetitions: prefs.favoriteCompetitions };
                  update({ favoriteTeams: [], favoriteMatches: [], favoriteCompetitions: [] });
                  toast("Favoritos removidos", { action: { label: "Desfazer", onClick: () => update(before) } });
                }}
                className="h-8 rounded-md border border-rule px-3 text-[13px] font-medium text-ink hover:bg-raised"
              >
                Limpar favoritos
              </button>
            </Setting>
          </Panel>
        </div>

        <Panel title="Fontes de dados">
          <p className="mb-3 text-[12.5px] leading-5 text-subtle">
            {DATA_SOURCE === "demo"
              ? "Esta versão usa apenas dados fictícios gerados localmente. Nenhum serviço externo está conectado."
              : "Dados reais coletados uma vez por dia pelo coletor do Matchday. Escanteios, cartões, finalizações, posse, xG e jogadores não aparecem: a fonte gratuita não traz esses números."}
          </p>
          <ul className="flex flex-col divide-y divide-rule text-[13px]">
            {sources.data?.map((s) => (
              <li key={s.id} className="py-2.5 first:pt-0">
                <p className="font-medium text-ink">{s.name}</p>
                <p className="text-xs text-faint">
                  {s.description} · atualizado {fmtNumericDate(s.updatedAt)}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </Page>
  );
}
