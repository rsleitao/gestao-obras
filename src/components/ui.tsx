import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icone, type NomeIcone } from "@/components/icones";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------------------------------------------------------------------------
// Botões
// ---------------------------------------------------------------------------

type Variante = "primario" | "secundario" | "perigo" | "discreto";

const estilosBotao: Record<Variante, string> = {
  primario: "bg-blue-600 text-white shadow-sm hover:bg-blue-700 focus-visible:outline-blue-600",
  secundario: "bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus-visible:outline-slate-500",
  perigo: "bg-white text-red-700 ring-1 ring-inset ring-red-300 hover:bg-red-50 focus-visible:outline-red-600",
  discreto: "text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-slate-500",
};

export const classeBotao = (variante: Variante = "primario", extra?: string) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
    estilosBotao[variante],
    extra,
  );

export function Botao({ variante = "primario", className, ...props }: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={classeBotao(variante, className)} {...props} />;
}

export function LinkBotao({ variante = "primario", className, ...props }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={classeBotao(variante, className)} {...props} />;
}

// ---------------------------------------------------------------------------
// Estrutura
// ---------------------------------------------------------------------------

export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-slate-600">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export type Tom = "azul" | "verde" | "vermelho" | "ambar" | "violeta" | "ciano" | "cinza";

const TONS: Record<Tom, { barra: string; chip: string }> = {
  azul: { barra: "bg-blue-600", chip: "bg-blue-50 text-blue-700 ring-blue-200" },
  verde: { barra: "bg-emerald-600", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  vermelho: { barra: "bg-red-600", chip: "bg-red-50 text-red-700 ring-red-200" },
  ambar: { barra: "bg-amber-500", chip: "bg-amber-50 text-amber-700 ring-amber-200" },
  violeta: { barra: "bg-violet-600", chip: "bg-violet-50 text-violet-700 ring-violet-200" },
  ciano: { barra: "bg-cyan-600", chip: "bg-cyan-50 text-cyan-700 ring-cyan-200" },
  cinza: { barra: "bg-slate-400", chip: "bg-slate-100 text-slate-700 ring-slate-200" },
};

export function Cartao({
  titulo,
  acoes,
  children,
  className,
  tom = "azul",
}: {
  titulo?: ReactNode;
  acoes?: ReactNode;
  children: ReactNode;
  className?: string;
  tom?: Tom;
}) {
  return (
    <section className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {(titulo || acoes) && (
        <header className="flex items-center justify-between gap-4 rounded-t-xl border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          {titulo && (
            <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
              <span aria-hidden="true" className={cx("h-5 w-1 shrink-0 rounded-full", TONS[tom].barra)} />
              {titulo}
            </h2>
          )}
          {acoes}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Número de destaque (custo, venda, lucro…), com ícone colorido. */
export function Indicador({
  rotulo,
  valor,
  icone,
  tom = "azul",
  detalhe,
}: {
  rotulo: string;
  valor: ReactNode;
  icone: NomeIcone;
  tom?: Tom;
  detalhe?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset", TONS[tom].chip)}>
        <Icone nome={icone} className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{rotulo}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-slate-900">{valor}</p>
        {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
      </div>
    </div>
  );
}

export function Alerta({ tipo = "erro", children }: { tipo?: "erro" | "sucesso" | "aviso" | "info"; children: ReactNode }) {
  const estilos = {
    erro: "border-red-200 bg-red-50 text-red-800",
    sucesso: "border-green-200 bg-green-50 text-green-800",
    aviso: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-blue-200 bg-blue-50 text-blue-900",
  }[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={cx("rounded-md border px-4 py-3 text-sm", estilos)}>
      {children}
    </div>
  );
}

export function Distintivo({ cor = "cinza", children }: { cor?: "cinza" | "verde" | "vermelho" | "amarelo" | "azul"; children: ReactNode }) {
  const estilos = {
    cinza: "bg-slate-100 text-slate-700",
    verde: "bg-green-100 text-green-800",
    vermelho: "bg-red-100 text-red-800",
    amarelo: "bg-amber-100 text-amber-900",
    azul: "bg-blue-100 text-blue-800",
  }[cor];
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", estilos)}>{children}</span>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-500">{children}</p>;
}

// ---------------------------------------------------------------------------
// Tabelas
// ---------------------------------------------------------------------------

export function Tabela({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, direita, className }: { children?: ReactNode; direita?: boolean; className?: string }) {
  return (
    <th scope="col" className={cx("border-b border-slate-200 bg-slate-100 px-3 py-2.5 font-semibold whitespace-nowrap text-slate-700", direita ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}

export function Td({ children, direita, className }: { children?: ReactNode; direita?: boolean; className?: string }) {
  return <td className={cx("px-3 py-2.5 text-slate-800", direita && "text-right tabular-nums whitespace-nowrap", className)}>{children}</td>;
}

// ---------------------------------------------------------------------------
// Formulários
// ---------------------------------------------------------------------------

export const classeInput =
  "block w-full rounded-md border-0 bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 " +
  "placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-blue-700 disabled:bg-slate-50 aria-[invalid=true]:ring-red-500";

export type BaseCampo = { rotulo: string; nome: string; erros?: string[]; ajuda?: ReactNode; className?: string };

export function Envolvente({ rotulo, nome, erros, ajuda, className, obrigatorio, children }: BaseCampo & { obrigatorio?: boolean; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={nome} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
        {obrigatorio && <span className="text-red-600"> *</span>}
      </label>
      {children}
      {ajuda && !erros?.length && <p className="mt-1 text-xs text-slate-500">{ajuda}</p>}
      {erros?.map((e) => (
        <p key={e} id={`${nome}-erro`} className="mt-1 text-xs text-red-700">
          {e}
        </p>
      ))}
    </div>
  );
}

export function Campo({ rotulo, nome, erros, ajuda, className, ...input }: BaseCampo & Omit<ComponentProps<"input">, "name" | "id">) {
  return (
    <Envolvente rotulo={rotulo} nome={nome} erros={erros} ajuda={ajuda} className={className} obrigatorio={input.required}>
      <input
        id={nome}
        name={nome}
        className={classeInput}
        aria-invalid={erros?.length ? true : undefined}
        aria-describedby={erros?.length ? `${nome}-erro` : undefined}
        {...input}
      />
    </Envolvente>
  );
}

/** Valor só de leitura (ex.: códigos automáticos). Não é enviado no formulário. */
export function CampoFixo({ rotulo, valor, ajuda, className }: { rotulo: string; valor: ReactNode; ajuda?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{rotulo}</span>
      <p className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900 ring-1 ring-inset ring-slate-200">{valor}</p>
      {ajuda && <p className="mt-1 text-xs text-slate-500">{ajuda}</p>}
    </div>
  );
}

export function CampoSelecao({
  rotulo,
  nome,
  erros,
  ajuda,
  className,
  opcoes,
  vazio,
  ...select
}: BaseCampo & Omit<ComponentProps<"select">, "name" | "id"> & { opcoes: { valor: string; texto: string }[]; vazio?: string }) {
  return (
    <Envolvente rotulo={rotulo} nome={nome} erros={erros} ajuda={ajuda} className={className} obrigatorio={select.required}>
      <select id={nome} name={nome} className={classeInput} aria-invalid={erros?.length ? true : undefined} {...select}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </Envolvente>
  );
}

export function CampoTexto({ rotulo, nome, erros, ajuda, className, ...textarea }: BaseCampo & Omit<ComponentProps<"textarea">, "name" | "id">) {
  return (
    <Envolvente rotulo={rotulo} nome={nome} erros={erros} ajuda={ajuda} className={className} obrigatorio={textarea.required}>
      <textarea id={nome} name={nome} rows={3} className={classeInput} aria-invalid={erros?.length ? true : undefined} {...textarea} />
    </Envolvente>
  );
}

// ---------------------------------------------------------------------------
// Pesquisa e paginação (formulários GET, funcionam sem JavaScript)
// ---------------------------------------------------------------------------

export function BarraPesquisa({ q, placeholder, arquivados, extra }: { q: string; placeholder: string; arquivados?: boolean; extra?: ReactNode }) {
  return (
    <form method="get" className="mb-4 flex flex-wrap items-center gap-3" role="search">
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label="Pesquisar"
        className={cx(classeInput, "max-w-sm")}
      />
      {extra}
      {arquivados !== undefined && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="arquivados" value="1" defaultChecked={arquivados} className="size-4 rounded border-slate-300" />
          Mostrar arquivados
        </label>
      )}
      <Botao type="submit" variante="secundario">
        Pesquisar
      </Botao>
    </form>
  );
}

export function Paginacao({ pagina, total, porPagina, parametros }: { pagina: number; total: number; porPagina: number; parametros: Record<string, string> }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (paginas <= 1) return <p className="mt-3 text-xs text-slate-500">{total} registo(s)</p>;
  const href = (p: number) => `?${new URLSearchParams({ ...parametros, pagina: String(p) }).toString()}`;
  return (
    <nav className="mt-3 flex items-center justify-between text-sm text-slate-600" aria-label="Paginação">
      <span>
        {total} registo(s) · página {pagina} de {paginas}
      </span>
      <div className="flex gap-2">
        {pagina > 1 && (
          <LinkBotao variante="secundario" href={href(pagina - 1)}>
            Anterior
          </LinkBotao>
        )}
        {pagina < paginas && (
          <LinkBotao variante="secundario" href={href(pagina + 1)}>
            Seguinte
          </LinkBotao>
        )}
      </div>
    </nav>
  );
}

export const POR_PAGINA = 50;

export function lerPagina(p: string | string[] | undefined) {
  const n = Number(Array.isArray(p) ? p[0] : p);
  return Number.isInteger(n) && n > 0 && n < 100000 ? n : 1;
}
