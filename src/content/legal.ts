import { APP_NAME, COMPANY_LEGAL_NAME } from '../config/brand'

export type LegalSection = {
  title: string
  paragraphs: string[]
}

export type LegalDocument = {
  id: 'terms' | 'privacy'
  title: string
  updatedAt: string
  intro: string
  sections: LegalSection[]
}

export const TERMS_DOCUMENT: LegalDocument = {
  id: 'terms',
  title: 'Termos de Uso',
  updatedAt: '11 de dezembro de 2026',
  intro: `Bem-vindo ao ${APP_NAME}. Ao criar uma conta ou utilizar a plataforma, você concorda com estes Termos de Uso. Leia com atenção antes de continuar.`,
  sections: [
    {
      title: 'Objeto do serviço',
      paragraphs: [
        `O ${APP_NAME} é uma plataforma digital de organização financeira pessoal que permite cadastrar transações, contas, cartões, metas, patrimônio e demais recursos relacionados ao controle financeiro do usuário.`,
        'Os recursos disponíveis podem evoluir com o tempo. Manteremos a experiência alinhada à proposta de clareza e privacidade dos dados financeiros.',
      ],
    },
    {
      title: 'Cadastro e conta',
      paragraphs: [
        'Você é responsável por fornecer informações verdadeiras, manter a confidencialidade da senha e por toda atividade realizada na sua conta.',
        'A verificação por e-mail (e, quando disponível, por SMS) faz parte das medidas de segurança para confirmar a titularidade do cadastro.',
        'Reservamo-nos o direito de suspender contas em caso de uso indevido, fraude, tentativa de acesso não autorizado ou violação destes termos.',
      ],
    },
    {
      title: 'Uso permitido',
      paragraphs: [
        'O serviço destina-se a uso pessoal e lícito. É proibido explorar vulnerabilidades, automatizar abusivamente o acesso, copiar a marca sem autorização ou utilizar a plataforma para atividades ilegais.',
        'Você permanece responsável pelos dados que inserir (valores, categorias, documentos e demais informações financeiras).',
      ],
    },
    {
      title: 'Planos, disponibilidade e alterações',
      paragraphs: [
        'Podemos atualizar funcionalidades, interfaces e políticas para melhorar o produto. Alterações relevantes nestes Termos serão comunicadas na própria plataforma ou por e-mail, quando aplicável.',
        'Embora busquemos alta disponibilidade, o serviço pode passar por manutenções, instabilidades de terceiros (como provedores de autenticação e hospedagem) ou indisponibilidades temporárias.',
      ],
    },
    {
      title: 'Limitação de responsabilidade',
      paragraphs: [
        `O ${APP_NAME} é uma ferramenta de apoio à organização financeira e não constitui aconselhamento financeiro, contábil ou jurídico.`,
        'Não nos responsabilizamos por decisões tomadas com base nas informações inseridas pelo usuário, nem por perdas decorrentes de senha comprometida por negligência do titular da conta.',
      ],
    },
    {
      title: 'Encerramento',
      paragraphs: [
        'Você pode solicitar o encerramento da conta pelos canais disponíveis na plataforma. Após o encerramento, dados poderão ser removidos ou anonimizados conforme a Política de Privacidade e obrigações legais.',
      ],
    },
    {
      title: 'Contato',
      paragraphs: [
        `Estes Termos são disponibilizados pela ${COMPANY_LEGAL_NAME}. Dúvidas podem ser enviadas pelos canais de suporte indicados na plataforma.`,
      ],
    },
  ],
}

export const PRIVACY_DOCUMENT: LegalDocument = {
  id: 'privacy',
  title: 'Política de Privacidade',
  updatedAt: '11 de dezembro de 2026',
  intro: `Esta Política descreve como o ${APP_NAME} coleta, usa, armazena e protege seus dados pessoais e financeiros, em conformidade com a Lei Geral de Proteção de Dados (LGPD).`,
  sections: [
    {
      title: 'Dados que coletamos',
      paragraphs: [
        'Dados de conta: nome, e-mail, senha (armazenada de forma criptografada pelo provedor de autenticação), telefone quando informado para verificação por SMS, e preferências como idioma/tema/moeda.',
        'Dados financeiros inseridos por você: lançamentos, categorias, contas, cartões, metas, objetivos e informações de patrimônio.',
        'Dados técnicos: registros de acesso, tipo de dispositivo/navegador e eventos necessários para segurança e funcionamento do serviço.',
      ],
    },
    {
      title: 'Finalidades do tratamento',
      paragraphs: [
        'Autenticar sua identidade, manter a sessão segura e prevenir fraudes.',
        'Prestar o serviço de organização financeira e exibir dashboards, extratos e planejamentos.',
        'Cumprir obrigações legais e responder a solicitações legítimas de autoridades, quando exigido.',
        'Melhorar a experiência do produto com base em métricas agregadas e não identificáveis, sempre que possível.',
      ],
    },
    {
      title: 'Base legal e compartilhamento',
      paragraphs: [
        'Tratamos dados com base na execução do contrato (prestação do serviço), no consentimento (quando aplicável, como comunicações opcionais) e no legítimo interesse para segurança da plataforma.',
        'Podemos utilizar processadores de confiança (ex.: autenticação, banco de dados e envio de e-mail/SMS). Esses parceiros atuam sob instruções contratuais e medidas de segurança adequadas.',
        'Não vendemos seus dados pessoais.',
      ],
    },
    {
      title: 'Armazenamento e segurança',
      paragraphs: [
        'Adotamos medidas técnicas e organizacionais para proteger seus dados, incluindo criptografia em trânsito, controle de acesso e isolamento por usuário.',
        'Nenhum sistema é 100% livre de riscos. Caso identifique atividade suspeita na conta, altere a senha e contate o suporte.',
      ],
    },
    {
      title: 'Retenção e exclusão',
      paragraphs: [
        'Mantemos os dados enquanto a conta estiver ativa e pelo período necessário ao serviço ou às obrigações legais.',
        'Você pode solicitar exclusão ou correção de dados pelos canais da plataforma, observados prazos e exceções legais.',
      ],
    },
    {
      title: 'Seus direitos (LGPD)',
      paragraphs: [
        'Você pode solicitar confirmação de tratamento, acesso, correção, anonimização, portabilidade, eliminação e informações sobre compartilhamentos, nos termos da LGPD.',
        'Também pode revogar consentimentos quando o tratamento depender deles, sem prejuízo da legalidade do tratamento anterior.',
      ],
    },
    {
      title: 'Contato do controlador',
      paragraphs: [
        `Controladora: ${COMPANY_LEGAL_NAME}. Para exercer direitos ou esclarecer dúvidas sobre privacidade no ${APP_NAME}, utilize os canais de suporte disponíveis na plataforma.`,
      ],
    },
  ],
}

export function getLegalDocument(id: LegalDocument['id']) {
  return id === 'terms' ? TERMS_DOCUMENT : PRIVACY_DOCUMENT
}
