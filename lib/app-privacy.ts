/** Una política por app. Mantener el slug estable al actualizar su contenido. */
export type AppPrivacy = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  packageName: string;
  updatedAt: string;
  version: string;
  summary: string[];
  sections: { id: string; title: string; paragraphs: string[]; items?: string[] }[];
};

export const PRIVACY_CONTACT = "edi.developer.dev@gmail.com";

export const appPrivacyPolicies: AppPrivacy[] = [{
  slug: "chilalo",
  name: "Chilalo",
  description: "Padrón, red de riego e inventario de campo, incluso sin conexión.",
  icon: "/apps/chilalo.png",
  packageName: "com.edidev.yaquapp",
  updatedAt: "2026-11-29",
  version: "1.0",
  summary: [
    "Los registros y las fotos se guardan en el dispositivo para trabajar sin señal y se sincronizan cuando hay conexión.",
    "La información se utiliza para el acceso a tu junta y la gestión del padrón, la red de riego y el inventario.",
    "Chilalo no vende datos personales ni incorpora publicidad o seguimiento publicitario.",
  ],
  sections: [
    {
      id: "alcance", title: "Quiénes somos y a quién se aplica",
      paragraphs: [
        "Esta política explica el tratamiento de información en Chilalo, desarrollada por Edinson Nuñez More bajo el nombre Edi Developer (EdiDeveloper en Google Play). Se aplica a la aplicación móvil, su sincronización y los servicios que permiten su funcionamiento.",
        "Chilalo es una herramienta de trabajo para juntas de usuarios y sus equipos. La junta u organización que habilita tu acceso administra sus registros y los permisos de sus integrantes. Si una solicitud afecta al padrón o a documentos de esa organización, puede ser necesario coordinar su atención con ella.",
        "Para consultas sobre esta política, privacidad o eliminación de datos, escribe a edi.developer.dev@gmail.com. Esta política corresponde a Chilalo; las demás aplicaciones de Edi Developer tienen sus propios documentos.",
      ],
    },
    {
      id: "datos", title: "Información que trata Chilalo",
      paragraphs: ["La información disponible depende de tu junta, tus permisos y las funciones que utilices:"],
      items: [
        "Acceso y cuenta: correo electrónico, credenciales de autenticación, identificador de usuario, sesión y junta asignada. La contraseña se transmite al servicio de autenticación; no se incluye en las fichas del padrón.",
        "Padrón: nombres o razón social, documentos de identificación registrados por personal autorizado, códigos y características de predios, áreas y vinculación con sus titulares y divisiones operativas.",
        "Red de riego y mapa: datos de canales, tramos y estructuras, coordenadas y geometrías dibujadas o editadas. Estas ubicaciones pueden asociarse a predios y a personas del padrón. No se realiza seguimiento continuo de la ubicación del dispositivo en segundo plano.",
        "Inventario: elemento inspeccionado, estado operativo, conservación, atención, fecha, observaciones, autoría y fotografías que elijas tomar o adjuntar.",
        "Información administrativa de la junta: cuando esté disponible y tengas permiso, puedes consultar datos de planificación de cultivo y riego (PCR), deudas y pedidos de agua. Chilalo no procesa pagos ni solicita tarjetas o cuentas bancarias para estas consultas.",
        "Datos técnicos necesarios: solicitudes de red, dirección IP y registros técnicos que los servicios de alojamiento, autenticación y almacenamiento pueden tratar para atender conexiones y proteger el servicio. No se utilizan para crear perfiles publicitarios.",
      ],
    },
    {
      id: "finalidades", title: "Para qué se utiliza la información",
      paragraphs: ["Se utiliza para autenticar tu acceso, aplicar los permisos de tu junta, consultar y actualizar registros, mostrar sus ubicaciones, documentar inspecciones y evidencias, resolver el estado de los cambios y mantener la copia local y la sincronización. También puede utilizarse para atender solicitudes de soporte y proteger el funcionamiento del servicio.", "No vendemos datos personales ni los usamos para segmentar anuncios. Chilalo no integra redes publicitarias ni utiliza un identificador de publicidad."],
    },
    {
      id: "offline", title: "Guardado en el dispositivo y sincronización",
      paragraphs: [
        "Los datos descargados, las fotos y los cambios pendientes se conservan en el almacenamiento local del dispositivo. Esto permite consultar información y registrar trabajo sin conexión. Cuando hay conexión y una sesión válida, los cambios pendientes pueden enviarse automáticamente a los servicios de la junta.",
        "Cerrar sesión no equivale a solicitar la eliminación de los registros locales o de los datos ya sincronizados. Borrar los datos de la aplicación o desinstalarla elimina su copia local y puede hacer perder cambios o fotos que todavía no se hayan enviado; no elimina por sí solo la información guardada en el servidor.",
        "Protege tu teléfono o tablet con un bloqueo de pantalla y evita usar cuentas de trabajo en dispositivos compartidos sin autorización.",
      ],
    },
    {
      id: "permisos", title: "Fotos, cámara y ubicaciones",
      paragraphs: [
        "La cámara se utiliza cuando eliges tomar una foto para una inspección. La galería permite adjuntar las imágenes que selecciones. Puedes omitir las fotos y revocar los permisos en los ajustes del dispositivo; las funciones que los necesiten dejarán de estar disponibles.",
        "Las ubicaciones de predios e infraestructura proceden de los datos de la junta o de los puntos y trazados que se registran en el mapa. Los servicios de cartografía pueden recibir solicitudes de la zona que estás visualizando. Los permisos declarados por el sistema no implican que se esté enviando una ubicación continuamente.",
        "Evita fotografiar documentos, rostros u otros datos personales que no sean necesarios para la inspección. No adjuntes información de terceros sin autorización.",
      ],
    },
    {
      id: "destinatarios", title: "Quién puede acceder y proveedores utilizados",
      paragraphs: [
        "Los registros sincronizados pueden ser consultados por las personas autorizadas de la junta según sus permisos. Las fotos y las observaciones forman parte de la evidencia de inventario de esa organización; no se publican como una galería abierta.",
        "Utilizamos Supabase para autenticación y base de datos, yaqu-services alojado en Railway para operaciones del servicio y Cloudflare R2 para el almacenamiento de las nuevas fotos de inspección. Las fotos se consultan mediante accesos autorizados. Puede existir información o fotografías históricas en servicios anteriores mientras se completa su migración.",
        "Estos proveedores tratan la información necesaria para prestar sus servicios. El procesamiento y almacenamiento pueden realizarse en países distintos del tuyo, según la infraestructura utilizada. También puede comunicarse información cuando exista una obligación legal aplicable.",
      ],
    },
    {
      id: "conservacion", title: "Conservación y seguridad",
      paragraphs: [
        "La copia local permanece mientras se conserve el almacenamiento de la aplicación. Los registros sincronizados se conservan mientras sean necesarios para la gestión de la junta y para atender las obligaciones aplicables. No se establece una eliminación automática general a los 90 días.",
        "Al atender una solicitud de supresión, se determina qué información puede eliminarse y cuál debe conservarse por obligaciones legales, administrativas o por pertenecer a registros de la organización. Si corresponde una limitación, se te informará de su motivo. Las copias de respaldo pueden mantener información hasta su sustitución o vencimiento conforme a los procesos de los proveedores.",
        "La comunicación con los servicios de producción utiliza HTTPS para proteger los datos en tránsito. El acceso se autentica y se limita mediante permisos. Estas medidas no equivalen a una garantía absoluta de seguridad ni a cifrado de extremo a extremo de todos los registros.",
      ],
    },
    {
      id: "derechos", title: "Solicitudes de acceso, rectificación o eliminación",
      paragraphs: [
        "Puedes solicitar información sobre tus datos, su acceso, corrección o eliminación y, cuando corresponda, la baja de tu cuenta. Escribe a edi.developer.dev@gmail.com con el asunto «Privacidad Chilalo» o «Eliminar cuenta Chilalo», e indica el correo de tu cuenta y la junta a la que perteneces.",
        "No envíes tu contraseña. Podremos solicitar la información mínima necesaria para verificar tu identidad y coordinar con la junta cuando la solicitud afecte a sus registros. La eliminación de una cuenta de acceso no implica necesariamente eliminar documentos o registros que la organización deba conservar.",
        "Las cuentas de acceso se habilitan fuera de la app por la organización; registrar un usuario en el padrón no crea una cuenta de inicio de sesión. También puedes comunicar una solicitud a la persona responsable de tu junta.",
      ],
    },
    {
      id: "menores", title: "Uso profesional y menores",
      paragraphs: ["Chilalo está dirigida a personas adultas autorizadas para realizar labores de gestión y trabajo de campo. No está diseñada para niños ni para recopilar deliberadamente sus datos. Si detectas un registro de un menor que requiera revisión, comunícalo al contacto de privacidad y a la junta correspondiente."],
    },
    {
      id: "cambios", title: "Actualizaciones de esta política",
      paragraphs: ["Podemos actualizar esta política cuando cambien las funciones, los proveedores o el tratamiento de datos. La versión vigente se publica en esta misma dirección y muestra su fecha de actualización. Cuando un cambio requiera información adicional o consentimiento, se comunicará mediante los canales o funciones que correspondan."],
    },
  ],
}];

export function getAppPrivacy(slug: string) {
  return appPrivacyPolicies.find((policy) => policy.slug === slug);
}
