import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { CabecalhoPagina, Cartao } from "@/components/ui";
import { criarFuncionario } from "../acoes";
import { FormularioFuncionario } from "../formulario";

export const metadata: Metadata = { title: "Novo funcionário" };

export default async function Pagina() {
  await exigirSessao();
  return (
    <>
      <CabecalhoPagina titulo="Novo funcionário" />
      <Cartao>
        <FormularioFuncionario acao={criarFuncionario} valoresIniciais={{}} />
      </Cartao>
    </>
  );
}
