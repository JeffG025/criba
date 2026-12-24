export type Area = 'lenguaje' | 'frontend' | 'backend' | 'movil' | 'datos' | 'nube' | 'devops' | 'ia' | 'pruebas' | 'plataforma' | 'practica' | 'diseno';
export interface Habilidad { id: string; nombre: string; area: Area; semanas: number }

// Nombre, área, semanas para tener lo básico partiendo de saber programar, patrón y "s" si importan las mayúsculas
type Fila = [id: string, nombre: string, area: Area, semanas: number, patron: string, sensible?: 's'];
const FILAS: Fila[] = [
  ['java', 'Java', 'lenguaje', 12, 'java(?:\\s?(?:8|11|17|21|25))?\\+?(?!\\s?script)'],
  ['javascript', 'JavaScript', 'lenguaje', 8, 'java\\s?script|es6\\+?|ecmascript|JS(?=[\\s,/)])'],
  ['typescript', 'TypeScript', 'lenguaje', 2, 'type\\s?script|TS(?=[,/)])'],
  ['python', 'Python', 'lenguaje', 8, 'python\\s?3?'],
  ['csharp', 'C#', 'lenguaje', 8, 'c#|c sharp'],
  ['cpp', 'C++', 'lenguaje', 16, 'c\\+\\+'],
  ['c', 'C', 'lenguaje', 12, 'C(?=\\s?(?:/\\s?C\\+\\+|,\\s?C\\+\\+| programming| language))|(?<=(?:lenguaje|language|in) )C(?=[\\s,.)])', 's'],
  ['go', 'Go', 'lenguaje', 6, 'Golang|golang|GoLang|Go(?=\\s*(?:[,/);]|or |and |lang|developer|engineer|programming|microservice|service|backend|y |o ))(?!\\s*,?\\s*(?:to|and get|and do) )|(?<=[,/(] ?|or |and |in )Go(?=[\\s.,/)]*(?:$|\\n|[,./)]))', 's'],
  ['rust', 'Rust', 'lenguaje', 12, 'Rust', 's'],
  ['ruby', 'Ruby', 'lenguaje', 8, 'ruby(?! on rails)'],
  ['php', 'PHP', 'lenguaje', 6, 'php\\s?\\d?'],
  ['kotlin', 'Kotlin', 'lenguaje', 4, 'kotlin'],
  ['swift', 'Swift', 'lenguaje', 8, 'Swift(?:UI)?', 's'],
  ['scala', 'Scala', 'lenguaje', 10, 'Scala', 's'],
  ['elixir', 'Elixir', 'lenguaje', 8, 'elixir'],
  ['r', 'R', 'lenguaje', 6, '(?<=(?:Python|SQL|SAS|in|or|and|MATLAB)[,/ ]+(?:or |and )?)R(?=[\\s,.)/])(?!\\s?&)', 's'],
  ['bash', 'Bash', 'lenguaje', 2, 'bash|shell script(?:s|ing)?|scripting en shell'],
  ['powershell', 'PowerShell', 'lenguaje', 2, 'powershell'],
  ['perl', 'Perl', 'lenguaje', 6, 'Perl', 's'],
  ['solidity', 'Solidity', 'lenguaje', 8, 'solidity|smart contracts?|contratos inteligentes'],
  ['abap', 'ABAP', 'lenguaje', 16, 'abap'],
  ['apex', 'Apex', 'lenguaje', 10, '(?<!Mobility )Apex(?!,)|Apex(?=, (?:LWC|Java|Visual|Light))', 's'],
  ['cobol', 'COBOL', 'lenguaje', 16, 'cobol|mainframe'],
  ['plsql', 'PL/SQL', 'lenguaje', 4, 'pl/?\\s?sql|t-?sql|stored procedures?|procedimientos almacenados'],
  ['sql', 'SQL', 'datos', 3, 'sql(?!\\s?(?:server|ite))|bases? de datos relacional(?:es)?|relational databases?|rdbms|query optimi[sz]ation'],
  ['htmlcss', 'HTML y CSS', 'frontend', 3, 'html5?|css3?|sass|scss|bootstrap'],
  ['react', 'React', 'frontend', 5, 'react(?:\\.?js)?(?:\\s?\\d+)?(?!\\s?native)(?=[^a-z]|$)'],
  ['nextjs', 'Next.js', 'frontend', 2, 'next\\.?\\s?js'],
  ['angular', 'Angular', 'frontend', 6, 'angular(?:\\.?js)?(?:\\s?\\d+\\+?)?'],
  ['vue', 'Vue', 'frontend', 4, 'vue(?:\\.?js)?(?:\\s?\\d)?|nuxt(?:\\.?js)?'],
  ['svelte', 'Svelte', 'frontend', 3, 'svelte(?:kit)?'],
  ['tailwind', 'Tailwind CSS', 'frontend', 1, 'tailwind(?:\\s?css)?'],
  ['redux', 'Manejo de estado (Redux, Zustand)', 'frontend', 1, 'redux|zustand|mobx|react query|tanstack(?: query)?|state management'],
  ['webpack', 'Vite o Webpack', 'frontend', 1, 'webpack|vite|rollup|esbuild|turbopack'],
  ['threejs', 'Three.js o WebGL', 'frontend', 6, 'three\\.?js|webgl'],
  ['accesibilidad', 'Accesibilidad web', 'frontend', 2, 'accessibility|accesibilidad|wcag|a11y'],
  ['thymeleaf', 'Thymeleaf', 'frontend', 1, 'thymeleaf|freemarker'],
  ['jsp', 'JSP y Servlets', 'backend', 2, 'jsps?|jsf|servlets?|struts'],
  ['jquery', 'jQuery', 'frontend', 1, 'jquery'],
  ['springboot', 'Spring Boot', 'backend', 6, 'spring\\s?-?boot|Springbt|spring (?:framework|mvc|cloud|data|webflux|core)|Spring(?=[,/)]| and | o | y )'],
  ['springsecurity', 'Spring Security', 'backend', 2, 'spring security'],
  ['hibernate', 'JPA / Hibernate', 'backend', 2, 'hibernate|jpa|jooq|mybatis'],
  ['javaee', 'Jakarta EE', 'backend', 6, 'java ?ee|j2ee|jakarta(?: ee)?|jboss|wildfly|weblogic|websphere|ejb'],
  ['quarkus', 'Quarkus o Micronaut', 'backend', 3, 'quarkus|micronaut'],
  ['maven', 'Maven o Gradle', 'backend', 1, 'maven|gradle'],
  ['node', 'Node.js', 'backend', 4, 'node\\.?\\s?js|Node(?=[\\s]*[,/)]| and | or | y | o |\\s+backend)'],
  ['express', 'Express', 'backend', 1, 'express\\.?js|Express(?=\\s*[,/)]| and | or | y | o )(?!\\s?/\\s?implied)'],
  ['nestjs', 'NestJS', 'backend', 2, 'nest\\.?js'],
  ['deno', 'Deno o Bun', 'backend', 1, 'Deno|Bun', 's'],
  ['django', 'Django', 'backend', 5, 'django(?: rest framework)?|drf'],
  ['fastapi', 'FastAPI o Flask', 'backend', 2, 'fast\\s?api|flask'],
  ['rails', 'Ruby on Rails', 'backend', 8, 'ruby on rails|rails|RoR'],
  ['laravel', 'Laravel o Symfony', 'backend', 5, 'laravel|symfony|codeigniter'],
  ['wordpress', 'WordPress', 'backend', 3, 'word\\s?press|woocommerce|drupal'],
  ['dotnet', '.NET', 'backend', 8, '(?:asp)?\\.net(?:\\s?(?:core|framework|mvc|\\d))?|dotnet|entity framework|blazor'],
  ['rest', 'APIs REST', 'backend', 2, 'rest(?:ful)?[\\s-]*(?:/\\w+ )?(?:apis?|web services|services|endpoints|servic\\w+)|apis? rest(?:ful)?|servicios rest|RESTful|REST(?=[,/)]| and | or | y | o )|api (?:design|development|integrations?)|dise(?:n|ñ)o de apis?|integraci(?:o|ó)n (?:de|con) apis?|openapi|swagger'],
  ['graphql', 'GraphQL', 'backend', 1, 'graphql|apollo'],
  ['grpc', 'gRPC', 'backend', 2, 'grpc|protobuf|protocol buffers'],
  ['websockets', 'WebSockets', 'backend', 1, 'web\\s?sockets?|webrtc|socket\\.io'],
  ['microservicios', 'Microservicios', 'backend', 4, 'micro-?\\s?servic(?:e|es|io|ios)|event[- ]driven|orientad[ao]s? a eventos'],
  ['distribuidos', 'Sistemas distribuidos', 'backend', 16, 'distributed systems?|sistemas distribuidos|high[- ]scale|large[- ]scale systems|alta escala'],
  ['kafka', 'Kafka', 'backend', 3, 'kafka|kinesis|pulsar'],
  ['rabbitmq', 'RabbitMQ o SQS', 'backend', 2, 'rabbit\\s?mq|sqs|sns|activemq|message queues?|colas de mensajes|pub/?sub'],
  ['auth', 'Autenticación y roles', 'backend', 2, 'role-based (?:access|authentication)|rbac|autenticaci(?:o|ó)n|user authentication|authentication (?:and|&) authorization'],
  ['jwt', 'JWT', 'backend', 1, 'jwts?|json web tokens?'],
  ['oauth', 'OAuth, OIDC o SSO', 'backend', 2, 'oauth\\s?2?(?:\\.0)?|oidc|openid(?: connect)?|saml|sso|keycloak|auth0|okta'],
  ['stripe', 'Stripe o pagos', 'backend', 1, 'Stripe|payment (?:gateways?|integrations?|processing)|pasarelas? de pago|mercado\\s?pago', 's'],
  ['shopify', 'Shopify', 'plataforma', 4, 'shopify|liquid templates?|magento|bigcommerce'],
  ['android', 'Android', 'movil', 8, 'android(?: (?:sdk|studio|native))?|jetpack compose'],
  ['ios', 'iOS', 'movil', 10, 'iOS(?: (?:sdk|native))?|xcode|objective-?c|uikit'],
  ['reactnative', 'React Native', 'movil', 3, 'react[\\s-]?native|expo(?= )'],
  ['flutter', 'Flutter', 'movil', 5, 'flutter|Dart'],
  ['postgresql', 'PostgreSQL', 'datos', 2, 'postgre\\s?sql|postgres|postgis'],
  ['mysql', 'MySQL', 'datos', 2, 'my\\s?sql|maria\\s?db'],
  ['sqlserver', 'SQL Server', 'datos', 2, '(?:ms |microsoft )?sql server|mssql'],
  ['oracle', 'Oracle Database', 'datos', 3, 'oracle(?: (?:db|database|sql|11g|12c|19c|\\d+\\w))?(?!\\s?(?:erp|fusion|cloud|netsuite|hcm|ebs|e-business|apex|corporation))'],
  ['mongodb', 'MongoDB o NoSQL', 'datos', 2, 'mongo\\s?db|mongo|no-?\\s?sql|dynamo\\s?db|cassandra|couchbase|cosmos\\s?db|document databases?'],
  ['redis', 'Redis o caché', 'datos', 1, 'redis|memcached|caffeine|caching(?: strateg\\w+)?|valkey'],
  ['elasticsearch', 'Elasticsearch', 'datos', 3, 'elastic\\s?search|opensearch|solr|elk(?: stack)?'],
  ['supabase', 'Supabase', 'datos', 1, 'supabase'],
  ['firebase', 'Firebase', 'datos', 1, 'firebase|firestore'],
  ['flyway', 'Migraciones de base de datos', 'datos', 1, 'flyway|liquibase|database migrations?|schema migrations?|migraciones'],
  ['prisma', 'Prisma u ORM de Node', 'datos', 1, 'prisma|drizzle|typeorm|sequelize'],
  ['snowflake', 'Snowflake, BigQuery o Redshift', 'datos', 4, 'snowflake|big\\s?query|redshift|databricks|synapse|data warehous\\w+|data lake(?:house)?s?'],
  ['spark', 'Spark', 'datos', 8, 'Spark|PySpark|pyspark|Hadoop|hadoop|Flink', 's'],
  ['airflow', 'Airflow o dbt', 'datos', 4, 'airflow|dbt|dagster|prefect|informatica|talend|ssis|fivetran'],
  ['etl', 'ETL y tuberías de datos', 'datos', 5, 'e[tl][tl]|etl/elt|data pipelines?|pipelines? de datos|data engineering|ingenieria de datos'],
  ['bi', 'Power BI, Tableau o Looker', 'datos', 3, 'power\\s?bi|tableau|looker(?: studio)?|qlik\\w*|metabase|data visuali[sz]ation'],
  ['excel', 'Excel', 'datos', 2, 'Excel(?! (?:in|at|as|and|with|when)\\b)|google sheets|hojas de c(?:a|á)lculo', 's'],
  ['modelado', 'Modelado de datos', 'datos', 3, 'data model(?:l?ing|s)?|database design|schema design|modelado (?:de datos|relacional)|relational modeling|dise(?:n|ñ)o de (?:la )?bases? de datos|database administration|administraci(?:o|ó)n de bases de datos'],
  ['aws', 'AWS', 'nube', 6, 'aws|amazon web services|ec2|s3|lambda|ecs|cloudformation|bedrock'],
  ['azure', 'Azure', 'nube', 6, 'azure(?!\\s?devops)'],
  ['gcp', 'Google Cloud', 'nube', 6, 'gcp|google cloud(?: platform)?|cloud run|vertex ai'],
  ['vercel', 'Vercel, Render o similares', 'nube', 1, 'Vercel|vercel|Netlify|netlify|Heroku|heroku|Render(?=[\\s]*[,;/)(.]|$)|Railway|Fly\\.io', 's'],
  ['cloudflare', 'Cloudflare', 'nube', 2, 'cloudflare(?: workers)?'],
  ['serverless', 'Serverless', 'nube', 2, 'serverless|cloud functions|azure functions'],
  ['docker', 'Docker', 'devops', 2, 'docker(?:[\\s-]?compose)?|containers?(?=[\\s,.)])(?! ship)|containeri[sz]\\w+|contenedores|podman'],
  ['kubernetes', 'Kubernetes', 'devops', 8, 'kubernetes|k8s|helm|openshift|eks|aks|gke|argo\\s?cd'],
  ['terraform', 'Terraform o IaC', 'devops', 4, 'terraform|pulumi|infrastructure[- ]as[- ]code|iac|infraestructura como codigo|cloud development kit|ansible|puppet'],
  ['cicd', 'CI/CD', 'devops', 2, 'ci\\s?[/&-]?\\s?cd|continuous (?:integration|delivery|deployment)|integraci(?:o|ó)n continua|github actions|gitlab[- ]ci(?:/cd)?|jenkins|circle\\s?ci|azure devops|bitbucket pipelines|teamcity'],
  ['git', 'Git', 'devops', 1, 'git|github|gitlab|bitbucket|version control|control de versiones'],
  ['linux', 'Linux', 'devops', 4, 'linux|unix|ubuntu|debian|red hat|rhel'],
  ['observabilidad', 'Monitoreo (Grafana, Datadog)', 'devops', 3, 'grafana|prometheus|data\\s?dog|new relic|splunk|sentry|observability|observabilidad|open\\s?telemetry|cloudwatch|dynatrace|monitoring (?:tools?|systems?)'],
  ['nginx', 'Nginx o Apache', 'devops', 1, 'nginx|apache(?: http| tomcat|2)|tomcat|haproxy'],
  ['redes', 'Redes', 'devops', 8, 'tcp/ip|networking (?:concepts|fundamentals|protocols)|vpn|firewalls?|cisco|ccna|redes de computadoras|computer networks'],
  ['virtualizacion', 'Virtualización', 'devops', 2, 'virtual\\s?box|vmware|hyper-?v|virtual machines|maquinas virtuales'],
  ['llm', 'Integración de LLM', 'ia', 3, 'llms?|large language models?|modelos? de lenguaje|gen(?:erative)?[\\s-]?ai|genai|ia generativa|inteligencia artificial generativa|openai|gpt-?\\d?\\w*|chatgpt|anthropic|claude|gemini|groq|mistral|llama\\s?\\d?|hugging\\s?face'],
  ['rag', 'RAG y búsqueda vectorial', 'ia', 3, 'rag|retrieval[- ]augmented(?: generation)?|recuperaci(?:o|ó)n aumentada|generaci(?:o|ó)n aumentada|embeddings?|vector (?:search|databases?|stores?|db)|b(?:u|ú)squeda vectorial|bases? de datos vectorial(?:es)?|pgvector|pinecone|weaviate|qdrant|chroma(?:db)?|milvus|semantic search'],
  ['agentes', 'Agentes de IA', 'ia', 3, 'ai agents?|agentic(?: \\w+)?|agentes? (?:de|con) ia|langchain|langgraph|llama\\s?index|crewai|autogen|mcp|model context protocol|semantic kernel|multi-agent|tool calling|function calling'],
  ['prompts', 'Diseño de prompts', 'ia', 1, 'prompt(?:s|ing)?(?: (?:engineering|design))?(?=[\\s,.)])(?! (?:response|payment|attention|service))|dise(?:n|ñ)o de prompts'],
  ['evaluacion', 'Evaluación de modelos', 'ia', 3, 'model evaluations?|llm evals?|evals|evaluation (?:frameworks?|pipelines?|suites?)|rlhf|data annotation|red[- ]teaming|evaluaci(?:o|ó)n de modelos'],
  ['asistentes', 'Programar con asistentes de IA', 'ia', 1, 'github copilot|copilot|cursor(?=[\\s,.)/])(?! position)|claude code|codex|windsurf|ai[- ](?:assisted|powered|native)? ?(?:coding|development) (?:tools?|assistants?)|ai coding (?:tools?|assistants?|agents?)|ai tools'],
  ['ml', 'Machine learning', 'ia', 16, 'machine learning|aprendizaje autom(?:a|á)tico|ml(?=[\\s,/)])|scikit-?learn|sklearn|xgboost|regression models?|regresi(?:o|ó)n|predictive models?'],
  ['deeplearning', 'PyTorch o TensorFlow', 'ia', 12, 'pytorch|tensorflow|keras|deep learning|neural networks?|jax|fine[- ]tuning'],
  ['vision', 'Visión por computadora', 'ia', 8, 'computer vision|visi(?:o|ó)n por computadora|visi(?:o|ó)n artificial|opencv|yolo\\s?v?\\d*|object detection'],
  ['pandas', 'Pandas y NumPy', 'ia', 2, 'pandas|numpy|jupyter|scipy|polars'],
  ['mlops', 'MLOps', 'ia', 8, 'mlops|mlflow|kubeflow|sagemaker|model serving|vllm'],
  ['nlp', 'Procesamiento de lenguaje', 'ia', 6, 'nlp|natural language processing|procesamiento de lenguaje natural|spacy'],
  ['pruebas', 'Pruebas automáticas', 'pruebas', 2, 'unit test(?:s|ing)?|automated test(?:s|ing)?|test automation|integration test(?:s|ing)?|pruebas (?:unitarias|autom(?:a|á)ticas|automatizadas|de integraci(?:o|ó)n)|escribo pruebas|writing tests|tdd|test[- ]driven|junit|mockito|jest|vitest|pytest|mocha|testing'],
  ['e2e', 'Pruebas en navegador', 'pruebas', 2, 'selenium|cypress(?! semi)|playwright|puppeteer|appium|end[- ]to[- ]end test(?:s|ing)?|e2e'],
  ['qa', 'QA manual', 'pruebas', 3, 'manual testing|test cases?|test plans?|casos de prueba|quality assurance|qa (?:engineer|analyst|testing|processes)|aseguramiento de (?:la )?calidad|testrail'],
  ['seguridad', 'Seguridad de aplicaciones', 'practica', 8, 'application security|appsec|owasp|penetration testing|pentest\\w*|vulnerabilit(?:y|ies)|cyber\\s?security|ciberseguridad|security best practices|secure coding|soc 2|siem|iso 27001'],
  ['salesforce', 'Salesforce', 'plataforma', 12, 'salesforce|sfdc|lightning web components|visualforce'],
  ['sap', 'SAP', 'plataforma', 20, 'sap(?: (?:s/4\\s?hana|hana|fiori|erp|btp|mm|sd|fico))?|s/4\\s?hana'],
  ['servicenow', 'ServiceNow', 'plataforma', 12, 'service\\s?now'],
  ['dynamics', 'Microsoft Dynamics o Power Platform', 'plataforma', 10, 'dynamics 365|d365|power (?:apps|automate|platform)|sharepoint|business central'],
  ['erp', 'ERP (Oracle, NetSuite, Workday, Odoo)', 'plataforma', 12, 'netsuite|workday|odoo|oracle (?:erp|fusion|ebs|e-business suite|hcm|cloud erp)|peoplesoft|coupa|jd edwards|infor'],
  ['hubspot', 'HubSpot', 'plataforma', 3, 'hubspot|marketo|pardot|zoho'],
  ['automatizacion', 'n8n, Make o Zapier', 'plataforma', 1, 'n8n|zapier|make\\.com|Make(?=[,/)])|workato|low-?code|no-?code'],
  ['rpa', 'RPA', 'plataforma', 5, 'rpa|uipath|automation anywhere|blue prism'],
  ['webflow', 'Webflow o Framer', 'plataforma', 2, 'webflow|framer|squarespace|wix'],
  ['bots', 'Bots de Telegram, Slack o WhatsApp', 'plataforma', 1, '(?:telegram|slack|discord|whatsapp)(?: business)?(?: (?:bots?|apis?|bot api|integrations?))|api de bots de telegram|bots? de telegram|chatbots?'],
  ['unity', 'Unity o Unreal', 'plataforma', 12, 'Unity(?:\\s?3D)?(?! Catalog)|Unreal(?: Engine)?|Godot', 's'],
  ['embebidos', 'Sistemas embebidos', 'plataforma', 16, 'embedded (?:systems?|software|c)|firmware|rtos|microcontrollers?|plc|scada|sistemas embebidos|fpga'],
  ['blockchain', 'Blockchain', 'plataforma', 10, 'block\\s?chain|web3|defi|ethereum|evm'],
  ['agil', 'Scrum o Kanban', 'practica', 1, 'agile|scrum|kanban|metodolog(?:i|í)as? (?:a|á)gil(?:es)?|jira|sprints?'],
  ['poo', 'Programación orientada a objetos', 'practica', 3, 'object[- ]oriented(?: \\w+)?|oop|programaci(?:o|ó)n orientada a objetos|poo|solid principles|principios solid|design patterns|patrones de dise(?:n|ñ)o|clean code|clean architecture'],
  ['algoritmos', 'Estructuras de datos y algoritmos', 'practica', 6, 'data structures|algorithms|estructuras? de datos|algoritmos'],
  ['revision', 'Revisión de código', 'practica', 1, 'code reviews?|peer reviews?|revisi(?:o|ó)n(?:es)? de c(?:o|ó)digo|leo c(?:o|ó)digo ajeno|reading unfamiliar codebases'],
  ['depurar', 'Depuración', 'practica', 2, 'debug(?:ging)?|troubleshoot(?:ing)?|depur(?:o|ar|aci(?:o|ó)n)|root cause analysis'],
  ['requerimientos', 'Levantamiento de requerimientos', 'practica', 3, 'requirements? (?:gathering|elicitation|analysis)|levantamiento de requerimientos|an(?:a|á)lisis de requerimientos|gather(?:ing)? requirements|bpmn|process modeling'],
  ['arquitectura', 'Diseño de sistemas', 'practica', 10, 'system design|software architecture|arquitectura de software|solution architecture|dise(?:n|ñ)o de sistemas|architectural decisions'],
  ['soporte', 'Soporte técnico', 'practica', 3, 'technical support|soporte t(?:e|é)cnico|help\\s?desk|service desk|mesa de ayuda|ticketing|zendesk|itil|customer support'],
  ['multitenant', 'Multiempresa (SaaS)', 'practica', 3, 'multi-?tenan(?:t|cy)|multiempresa|saas'],
  ['figma', 'Figma', 'diseno', 1, 'figma|sketch(?=,)|adobe xd'],
  ['ux', 'Diseño de interfaz', 'diseno', 6, 'ui/ux|ux/ui|user experience design|dise(?:n|ñ)o de interfaces|wireframes?|prototyp(?:es|ing)|prototipos|design systems?'],
  ['responsivo', 'Diseño adaptable', 'frontend', 1, 'responsive(?: (?:design|web|layouts?|interfaces))?|mobile-first|dise(?:n|ñ)o responsivo|cross-browser'],
];

export const HABILIDADES: Habilidad[] = FILAS.map(([id, nombre, area, semanas]) => ({ id, nombre, area, semanas }));
// Todas en una sola expresión: así cada texto se recorre dos veces y no una por habilidad
const GRUPOS = [false, true].map((sensible) => {
  const filas = FILAS.filter((f) => Boolean(f[5]) === sensible);
  const armar = (p: string, marcas: string) => new RegExp(`(?<![\\w#+])(?:${p})(?![\\w#+])`, sensible ? marcas : `${marcas}i`);
  const vistas = new Map<string, string>();
  const sueltas = filas.map((f): [string, RegExp] => [f[0], armar(f[4], 'y')]);
  // De quién es lo hallado se averigua una vez por cada texto distinto
  const dueno = (t: string, de: number, s: string) => {
    let id = vistas.get(s);
    if (id === undefined) vistas.set(s, (id = sueltas.find(([, r]) => { r.lastIndex = de; return r.exec(t)?.[0] === s; })?.[0] ?? ''));
    return id;
  };
  return { todas: armar(filas.map((f) => `(?:${f[4]})`).join('|'), 'g'), dueno };
});
const POR_ID = new Map(HABILIDADES.map((h) => [h.id, h]));
export const habilidad = (id: string) => POR_ID.get(id);

const EN: Record<string, string> = {
  htmlcss: 'HTML and CSS', redux: 'State management (Redux, Zustand)', webpack: 'Vite or Webpack', threejs: 'Three.js or WebGL', accesibilidad: 'Web accessibility', quarkus: 'Quarkus or Micronaut', maven: 'Maven or Gradle', deno: 'Deno or Bun',
  fastapi: 'FastAPI or Flask', laravel: 'Laravel or Symfony', rest: 'REST APIs', microservicios: 'Microservices', distribuidos: 'Distributed systems', rabbitmq: 'RabbitMQ or SQS', auth: 'Authentication and roles', oauth: 'OAuth, OIDC or SSO', jsp: 'JSP and Servlets', stripe: 'Stripe or payments',
  mongodb: 'MongoDB or NoSQL', redis: 'Redis or caching', flyway: 'Database migrations', prisma: 'Prisma or Node ORM', snowflake: 'Snowflake, BigQuery or Redshift', airflow: 'Airflow or dbt', etl: 'ETL and data pipelines', bi: 'Power BI, Tableau or Looker',
  modelado: 'Data modeling', vercel: 'Vercel, Render or similar', terraform: 'Terraform or IaC', observabilidad: 'Monitoring (Grafana, Datadog)', nginx: 'Nginx or Apache', redes: 'Networking', virtualizacion: 'Virtualization', llm: 'LLM integration',
  rag: 'RAG and vector search', agentes: 'AI agents', prompts: 'Prompt design', evaluacion: 'Model evaluation', asistentes: 'Coding with AI assistants', deeplearning: 'PyTorch or TensorFlow', vision: 'Computer vision', pandas: 'Pandas and NumPy',
  nlp: 'Language processing', pruebas: 'Automated testing', e2e: 'Browser testing', qa: 'Manual QA', seguridad: 'Application security', dynamics: 'Microsoft Dynamics or Power Platform', automatizacion: 'n8n, Make or Zapier', webflow: 'Webflow or Framer',
  bots: 'Telegram, Slack or WhatsApp bots', unity: 'Unity or Unreal', embebidos: 'Embedded systems', agil: 'Scrum or Kanban', poo: 'Object-oriented programming', algoritmos: 'Data structures and algorithms', revision: 'Code review', depurar: 'Debugging',
  requerimientos: 'Requirements gathering', arquitectura: 'System design', soporte: 'Technical support', multitenant: 'Multi-tenant SaaS', ux: 'Interface design', responsivo: 'Responsive design',
};
// Las que la persona agregó a mano llevan su nombre en el identificador
export const nombreHabilidad = (id: string, idioma: 'es' | 'en') => (id.startsWith('x:') ? id.slice(2) : (idioma === 'en' ? EN[id] : undefined) ?? POR_ID.get(id)?.nombre ?? id);

// Nombres que juntan varias herramientas: sirven para comparar, no para decir que se saben todas
export const esGrupo = (id: string) => /\s[ou]\s|\(/.test(POR_ID.get(id)?.nombre ?? '');
// De un grupo, la parte que la persona escribió: "jwt" se guarda como "JWT"
export const parteDe = (id: string, s: string) => (POR_ID.get(id)?.nombre ?? '').split(/,\s*|\s+[ou]\s+|\s*[()/]\s*/).find((x) => sinAcentos(x).toLowerCase() === sinAcentos(s).toLowerCase()) ?? s;

// Quien sabe la primera también cumple con las otras
const IMPLICA: Record<string, string[]> = {
  springboot: ['java', 'maven'], hibernate: ['java', 'sql'], springsecurity: ['springboot', 'java', 'auth'], quarkus: ['java'], thymeleaf: ['htmlcss'], jsp: ['java', 'htmlcss'], react: ['javascript', 'htmlcss'], nextjs: ['react', 'javascript', 'htmlcss'], angular: ['typescript', 'javascript', 'htmlcss'], vue: ['javascript', 'htmlcss'],
  reactnative: ['react', 'javascript'], typescript: ['javascript'], node: ['javascript'], express: ['node', 'javascript', 'rest'], nestjs: ['node', 'typescript', 'javascript', 'rest'], django: ['python'], fastapi: ['python', 'rest'], rails: ['ruby'], laravel: ['php'],
  postgresql: ['sql'], mysql: ['sql'], oracle: ['sql'], sqlserver: ['sql'], plsql: ['sql'], supabase: ['postgresql', 'sql'], rag: ['llm'], agentes: ['llm'], prompts: ['llm'], deeplearning: ['ml'], vision: ['ml'], cicd: ['git'], kubernetes: ['docker'],
  dotnet: ['csharp'], e2e: ['pruebas'],
};
export function conImplicitas(ids: Iterable<string>): Set<string> {
  const r = new Set<string>();
  const pasar = (id: string) => { if (r.has(id)) return; r.add(id); IMPLICA[id]?.forEach(pasar); };
  for (const id of ids) pasar(id);
  return r;
}

// Saber una de cada renglón acorta mucho aprender las demás
const FAMILIAS = [
  ['postgresql', 'mysql', 'sqlserver', 'oracle'], ['react', 'nextjs', 'reactnative', 'vue', 'svelte'], ['javascript', 'typescript'], ['java', 'kotlin'], ['java', 'csharp'], ['springboot', 'quarkus', 'javaee'], ['springboot', 'dotnet'], ['node', 'nestjs', 'deno'], ['express', 'nestjs'],
  ['python', 'fastapi'], ['python', 'pandas'], ['llm', 'rag', 'agentes', 'prompts', 'evaluacion'], ['supabase', 'firebase'], ['vercel', 'cloudflare', 'serverless'], ['rest', 'graphql', 'grpc'], ['android', 'kotlin', 'flutter'], ['hibernate', 'prisma'], ['aws', 'azure', 'gcp'],
  ['docker', 'kubernetes'], ['thymeleaf', 'jsp'], ['springboot', 'jsp', 'springsecurity'], ['auth', 'jwt', 'oauth'], ['ml', 'deeplearning', 'pandas'], ['htmlcss', 'tailwind', 'responsivo'], ['pruebas', 'e2e', 'qa'], ['bots', 'automatizacion'], ['sql', 'plsql', 'modelado'], ['redis', 'mongodb'], ['llm', 'asistentes'],
];
const CERCANAS = new Map<string, Set<string>>();
for (const f of FAMILIAS) for (const a of f) for (const b of f) if (a !== b) { const s = CERCANAS.get(a) ?? new Set<string>(); s.add(b); CERCANAS.set(a, s); }
export const cercanaDe = (id: string, tiene: ReadonlySet<string>) => [...(CERCANAS.get(id) ?? [])].find((x) => tiene.has(x)) ?? '';

export interface Hallazgo { id: string; de: number; a: number }
// Quita acentos sin mover posiciones, para poder citar el texto original
export const sinAcentos = (s: string) => s.replace(/[\u00c0-\u024f]/g, (c) => c.normalize('NFD')[0]);

export function habilidadesEn(texto: string): Hallazgo[] {
  const t = sinAcentos(texto);
  const r: Hallazgo[] = [];
  for (const { todas, dueno } of GRUPOS) for (const m of t.matchAll(todas)) { const id = dueno(t, m.index, m[0]); if (id) r.push({ id, de: m.index, a: m.index + m[0].length }); }
  // Si una coincidencia cae dentro de otra más larga, gana la larga
  r.sort((x, y) => x.de - y.de || y.a - x.a);
  let larga: Hallazgo | null = null;
  return r.filter((x) => {
    if (larga && larga.a >= x.a && larga.a - larga.de > x.a - x.de) return false;
    if (!larga || x.a > larga.a) larga = x;
    return true;
  });
}
