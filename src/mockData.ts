/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Client {
  id: string;
  name: string;
  cnpj: string;
  city: string;
  state: string;
}

export interface CTe {
  id: string; // Unique GUID/Random
  number: string; // e.g. "0001053"
  date: string; // YYYY-MM-DD
  clientId: string; // Ref to Client
  originCity: string;
  originState: string;
  destCity: string;
  destState: string;
  weight: number; // in kg
  freightValue: number; // R$
  icmsValue: number; // R$
  accessKey: string; // 44 digits
  status: 'Pendente' | 'Faturado' | 'Cancelado';
  invoiceId?: string; // Optional ref to Invoice
}

export interface Invoice {
  id: string; // FAT-YYYY-XXXX
  clientId: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  cteIds: string[]; // List of CT-e numbers included in this invoice
  totalValue: number;
  icmsTotal: number;
  status: 'Pendente' | 'Pago' | 'Atrasado';
  paymentDate?: string;
  billingMessage?: string; // Observações
}

// Seed Clients
export const initialClients: Client[] = [
  { id: 'cli-1', name: 'Ambev Distribuidora S.A.', cnpj: '07.526.557/0001-85', city: 'São Paulo', state: 'SP' },
  { id: 'cli-2', name: 'Natura Cosméticos S.A.', cnpj: '50.190.435/0001-95', city: 'Cajamar', state: 'SP' },
  { id: 'cli-3', name: 'Seara Alimentos Ltda.', cnpj: '02.914.460/0001-50', city: 'Itajaí', state: 'SC' },
  { id: 'cli-4', name: 'Nestlé Brasil S.A.', cnpj: '60.398.369/0001-85', city: 'Ribeirão Preto', state: 'SP' },
  { id: 'cli-5', name: 'Magazine Luiza S.A.', cnpj: '47.960.950/0001-21', city: 'Franca', state: 'SP' },
];

// Helper to generate a random 44-digit Access Key
export function generateAccessKey(type: string = '35'): string {
  let key = type + '2605'; // Year Month (e.g. 2605 -> May 2026)
  // Fill the rest with random digits to make 44 digits
  for (let i = 0; i < 38; i++) {
    key += Math.floor(Math.random() * 10).toString();
  }
  return key;
}

// Initial seed for CT-es
export const initialCTes: CTe[] = [
  // Faturados currently linked to initial invoices
  {
    id: 'cte-1',
    number: '0004120',
    date: '2026-05-02',
    clientId: 'cli-1',
    originCity: 'Guarulhos',
    originState: 'SP',
    destCity: 'Rio de Janeiro',
    destState: 'RJ',
    weight: 12500,
    freightValue: 4850.00,
    icmsValue: 582.00,
    accessKey: generateAccessKey(),
    status: 'Faturado',
    invoiceId: 'FAT-2026-001',
  },
  {
    id: 'cte-2',
    number: '0004121',
    date: '2026-05-03',
    clientId: 'cli-1',
    originCity: 'Santos',
    originState: 'SP',
    destCity: 'Resende',
    destState: 'RJ',
    weight: 8400,
    freightValue: 3200.00,
    icmsValue: 384.00,
    accessKey: generateAccessKey(),
    status: 'Faturado',
    invoiceId: 'FAT-2026-001',
  },
  {
    id: 'cte-3',
    number: '0004122',
    date: '2026-05-05',
    clientId: 'cli-2',
    originCity: 'Campinas',
    originState: 'SP',
    destCity: 'Belo Horizonte',
    destState: 'MG',
    weight: 4200,
    freightValue: 2600.00,
    icmsValue: 312.00,
    accessKey: generateAccessKey(),
    status: 'Faturado',
    invoiceId: 'FAT-2026-002', // Overdue invoice
  },
  {
    id: 'cte-4',
    number: '0004123',
    date: '2026-05-06',
    clientId: 'cli-3',
    originCity: 'Itajaí',
    originState: 'SC',
    destCity: 'Curitiba',
    destState: 'PR',
    weight: 18000,
    freightValue: 6100.00,
    icmsValue: 732.00,
    accessKey: generateAccessKey(),
    status: 'Faturado',
    invoiceId: 'FAT-2026-003',
  },

  // Pendentes - available for direct billing exercises
  {
    id: 'cte-5',
    number: '0004124',
    date: '2026-05-12',
    clientId: 'cli-1',
    originCity: 'Sumaré',
    originState: 'SP',
    destCity: 'Londrina',
    destState: 'PR',
    weight: 14200,
    freightValue: 5400.00,
    icmsValue: 648.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-6',
    number: '0004125',
    date: '2026-05-14',
    clientId: 'cli-1',
    originCity: 'Bauru',
    originState: 'SP',
    destCity: 'Uberlândia',
    destState: 'MG',
    weight: 9800,
    freightValue: 3950.00,
    icmsValue: 474.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-7',
    number: '0004126',
    date: '2026-05-15',
    clientId: 'cli-2',
    originCity: 'Cajamar',
    originState: 'SP',
    destCity: 'Salvador',
    destState: 'BA',
    weight: 5500,
    freightValue: 4900.00,
    icmsValue: 588.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-8',
    number: '0004127',
    date: '2026-05-18',
    clientId: 'cli-4',
    originCity: 'Ribeirão Preto',
    originState: 'SP',
    destCity: 'Porto Alegre',
    destState: 'RS',
    weight: 22000,
    freightValue: 8800.00,
    icmsValue: 1056.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-9',
    number: '0004128',
    date: '2026-05-20',
    clientId: 'cli-4',
    originCity: 'Araras',
    originState: 'SP',
    destCity: 'Vitória',
    destState: 'ES',
    weight: 15100,
    freightValue: 5800.00,
    icmsValue: 696.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-10',
    number: '0004129',
    date: '2026-05-21',
    clientId: 'cli-5',
    originCity: 'Uberaba',
    originState: 'MG',
    destCity: 'São Paulo',
    destState: 'SP',
    weight: 11000,
    freightValue: 4200.00,
    icmsValue: 504.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-11',
    number: '0004130',
    date: '2026-05-22',
    clientId: 'cli-2',
    originCity: 'Cajamar',
    originState: 'SP',
    destCity: 'Juiz de Fora',
    destState: 'MG',
    weight: 3800,
    freightValue: 1850.00,
    icmsValue: 222.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
  {
    id: 'cte-12',
    number: '0004131',
    date: '2026-05-23',
    clientId: 'cli-3',
    originCity: 'Itajaí',
    originState: 'SC',
    destCity: 'Chapecó',
    destState: 'SC',
    weight: 14500,
    freightValue: 4900.00,
    icmsValue: 588.00,
    accessKey: generateAccessKey(),
    status: 'Pendente',
  },
];

// Seed Invoices (May 2026 context. Current day is May 25, 2026)
export const initialInvoices: Invoice[] = [
  {
    id: 'FAT-2026-001',
    clientId: 'cli-1',
    issueDate: '2026-05-05',
    dueDate: '2026-06-05', // Future due date -> Pendente
    cteIds: ['cte-1', 'cte-2'],
    totalValue: 8050.00,
    icmsTotal: 966.00,
    status: 'Pendente',
  },
  {
    id: 'FAT-2026-002',
    clientId: 'cli-2',
    issueDate: '2026-05-01',
    dueDate: '2026-05-20', // Due date was May 20 (before current May 25) -> Atrasado !
    cteIds: ['cte-3'],
    totalValue: 2600.00,
    icmsTotal: 312.00,
    status: 'Atrasado',
  },
  {
    id: 'FAT-2026-003',
    clientId: 'cli-3',
    issueDate: '2026-05-08',
    dueDate: '2026-05-24', // Due date May 24 (just paid yesterday or today) -> Pago
    cteIds: ['cte-4'],
    totalValue: 6100.00,
    icmsTotal: 732.00,
    status: 'Pago',
    paymentDate: '2026-05-24',
  }
];

// Reusable exact XML snippets simulating CT-e standard XMLs for user to test import
export const mockXmlTemplates = [
  {
    title: 'CT-e 4132 - Natura Cosméticos',
    filename: 'cte-0004132-natura.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<cteProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/cte">
  <CTe>
    <infCte Id="CTe35260550190435000195570010000041321749102854">
      <ide>
        <cUF>35</cUF>
        <cCT>74910285</cCT>
        <CFOP>5352</CFOP>
        <natOp>PRESTACAO DE SERVICO DE TRANSPORTE</natOp>
        <mod>57</mod>
        <serie>1</serie>
        <nCT>4132</nCT>
        <dhEmi>2026-05-24T14:32:00-03:00</dhEmi>
        <tpImp>1</tpImp>
        <tpEmis>1</tpEmis>
        <xOrig>Cajamar</xOrig>
        <xDest>Ribeirao Preto</xDest>
      </ide>
      <emit>
        <CNPJ>12345678000100</CNPJ>
        <IE>111222333444</IE>
        <xNome>WORK TRANSPORTES LTDA</xNome>
        <enderEmit>
          <xLgr>Av das Nacoes Unidas</xLgr>
          <n>12551</n>
          <xBairro>Chacara Santo Antonio</xBairro>
          <xMun>Sao Paulo</xMun>
          <UF>SP</UF>
        </enderEmit>
      </emit>
      <dest>
        <CNPJ>50190435000195</CNPJ>
        <xNome>Natura Cosmeticos S.A.</xNome>
        <enderDest>
          <xLgr>Avenida Alexandre Colares</xLgr>
          <n>1188</n>
          <xMun>Cajamar</xMun>
          <UF>SP</UF>
        </enderDest>
      </dest>
      <vPrest>
        <vTPrest>3350.00</vTPrest>
        <vRec>3350.00</vRec>
      </vPrest>
      <imp>
        <ICMS>
          <ICMS00>
            <CST>00</CST>
            <vBC>3350.00</vBC>
            <pICMS>12.00</pICMS>
            <vICMS>402.00</vICMS>
          </ICMS00>
        </ICMS>
      </imp>
      <infCTeNorm>
        <infCarga>
          <vCarga>85000.00</vCarga>
          <proPred>COSMETICOS</proPred>
          <infQ>
            <cUnid>01</cUnid>
            <tpMed>PESO BRUTO</tpMed>
            <qCarga>6200.00</qCarga>
          </infQ>
        </infCarga>
      </infCTeNorm>
    </infCte>
  </CTe>
</cteProc>`
  },
  {
    title: 'CT-e 4133 - Ambev Distribuidora',
    filename: 'cte-0004133-ambev.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<cteProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/cte">
  <CTe>
    <infCte Id="CTe35260507526557000185570010000041331298471649">
      <ide>
        <cUF>35</cUF>
        <cCT>12984716</cCT>
        <CFOP>6352</CFOP>
        <natOp>PRESTACAO DE SERVICO DE TRANSPORTE DE CARGA</natOp>
        <mod>57</mod>
        <serie>1</serie>
        <nCT>4133</nCT>
        <dhEmi>2026-05-25T09:15:00-03:00</dhEmi>
        <tpImp>1</tpImp>
        <tpEmis>1</tpEmis>
        <xOrig>Sao Paulo</xOrig>
        <xDest>Belo Horizonte</xDest>
      </ide>
      <emit>
        <CNPJ>12345678000100</CNPJ>
        <IE>111222333444</IE>
        <xNome>WORK TRANSPORTES LTDA</xNome>
        <enderEmit>
          <xLgr>Av das Nacoes Unidas</xLgr>
          <n>12551</n>
          <xBairro>Chacara Santo Antonio</xBairro>
          <xMun>Sao Paulo</xMun>
          <UF>SP</UF>
        </enderEmit>
      </emit>
      <dest>
        <CNPJ>07526557000185</CNPJ>
        <xNome>Ambev Distribuidora S.A.</xNome>
        <enderDest>
          <xLgr>Avenida Dr. Mauro Lindemberg</xLgr>
          <n>5000</n>
          <xMun>Sao Paulo</xMun>
          <UF>SP</UF>
        </enderDest>
      </dest>
      <vPrest>
        <vTPrest>7150.00</vTPrest>
        <vRec>7150.00</vRec>
      </vPrest>
      <imp>
        <ICMS>
          <ICMS00>
            <CST>00</CST>
            <vBC>7150.00</vBC>
            <pICMS>12.00</pICMS>
            <vICMS>858.00</vICMS>
          </ICMS00>
        </ICMS>
      </imp>
      <infCTeNorm>
        <infCarga>
          <vCarga>140000.00</vCarga>
          <proPred>BEBIDAS</proPred>
          <infQ>
            <cUnid>01</cUnid>
            <tpMed>PESO BRUTO</tpMed>
            <qCarga>19800.00</qCarga>
          </infQ>
        </infCarga>
      </infCTeNorm>
    </infCte>
  </CTe>
</cteProc>`
  },
  {
    title: 'CT-e 4134 - Magazine Luiza',
    filename: 'cte-0004134-magalu.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<cteProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/cte">
  <CTe>
    <infCte Id="CTe35260547960950000121570010000041341029837561">
      <ide>
        <cUF>35</cUF>
        <cCT>10298375</cCT>
        <CFOP>5352</CFOP>
        <natOp>PRESTACAO DE SERVICO DE TRANSPORTE INTERMUNICIPAL</natOp>
        <mod>57</mod>
        <serie>1</serie>
        <nCT>4134</nCT>
        <dhEmi>2026-05-25T10:10:00-03:00</dhEmi>
        <tpImp>1</tpImp>
        <tpEmis>1</tpEmis>
        <xOrig>Franca</xOrig>
        <xDest>Campinas</xDest>
      </ide>
      <emit>
        <CNPJ>12345678000100</CNPJ>
        <IE>111222333444</IE>
        <xNome>WORK TRANSPORTES LTDA</xNome>
        <enderEmit>
          <xLgr>Av das Nacoes Unidas</xLgr>
          <n>12551</n>
          <xBairro>Chacara Santo Antonio</xBairro>
          <xMun>Sao Paulo</xMun>
          <UF>SP</UF>
        </enderEmit>
      </emit>
      <dest>
        <CNPJ>47960950000121</CNPJ>
        <xNome>Magazine Luiza S.A.</xNome>
        <enderDest>
          <xLgr>Rua Voluntarios da Patria</xLgr>
          <n>1500</n>
          <xMun>Franca</xMun>
          <UF>SP</UF>
        </enderDest>
      </dest>
      <vPrest>
        <vTPrest>2480.00</vTPrest>
        <vRec>2480.00</vRec>
      </vPrest>
      <imp>
        <ICMS>
          <ICMS00>
            <CST>00</CST>
            <vBC>2480.00</vBC>
            <pICMS>12.00</pICMS>
            <vICMS>297.60</vICMS>
          </ICMS00>
        </ICMS>
      </imp>
      <infCTeNorm>
        <infCarga>
          <vCarga>32000.00</vCarga>
          <proPred>MERCADORIAS DIVERSAS</proPred>
          <infQ>
            <cUnid>01</cUnid>
            <tpMed>PESO BRUTO</tpMed>
            <qCarga>5100.00</qCarga>
          </infQ>
        </infCarga>
      </infCTeNorm>
    </infCte>
  </CTe>
</cteProc>`
  }
];
