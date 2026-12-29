import type { CropKey, Language, UnitKey } from '../types/app';

export interface AppStrings {
  appTitle: string;
  drawerEmail: string;
  menu: {
    home: string;
    help: string;
    info: string;
    language: string;
    logout: string;
    back: string;
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    email: string;
    emailHelper: string;
    password: string;
    passwordHelper: string;
    login: string;
    register: string;
    forgotPassword: string;
    forgotPasswordBody: string;
    noAccount: string;
    hasAccount: string;
    invalidCredentials: string;
    firstName: string;
    firstNameHelper: string;
    lastName: string;
    lastNameHelper: string;
    phone: string;
    phoneHelper: string;
    company: string;
    companyHelper: string;
    emailTaken: string;
    demoHint: string;
    optional: string;
  };
  home: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    newCount: string;
    lotLabel: (lote: string) => string;
    openData: string;
    noDataTitle: string;
    noDataBody: string;
  };
  process: {
    setDistance: string;
    setReadingArea: string;
    setSize: string;
    startCamera: string;
    stopCamera: string;
    count: string;
    finishCounting: string;
    cameraPermissionTitle: string;
    cameraPermissionBody: string;
    grantPermission: string;
    openSettings: string;
    noCameraDevice: string;
    gpsLabel: (lat: number, lon: number) => string;
    cameraIdleTitle: string;
    cameraIdleBody: string;
    plantsChip: string;
  };
  user: {
    companyHint: string;
    companyHelper: string;
    nameHint: string;
    nameHelper: string;
    fieldHint: string;
    fieldHelper: string;
    lotHint: string;
    lotHelper: string;
    cropDefault: string;
    unitsDefault: string;
    furrowHint: string;
    furrowHelper: string;
    phoneHint: string;
    phoneHelper: string;
    emailHint: string;
    emailHelper: string;
    sectionOperator: string;
    sectionPlot: string;
    sectionMeasure: string;
    sectionContact: string;
    optional: string;
    validate: string;
    validated: string;
    report: string;
    continue: string;
    crops: Record<CropKey, string>;
    units: Record<UnitKey, string>;
  };
  info: {
    title: string;
    body: string;
  };
  dialogs: {
    locatingTitle: string;
    locatingBody: string;
    gpsWarnTitle: string;
    gpsWarnBody: string;
    makeReportTitle: string;
    makeReportBody: (unitText: string, totalM: number, countTotal: number) => string;
    countedLead: (unitText: string) => string;
    experimentalSpacing: (averageCm: string, cvPercent: string) => string;
    experimentalSpacingMissing: string;
    experimentalDoubles: (count: number) => string;
    experimentalDoublesMissing: string;
    statPerHa: string;
    statPerM2: string;
    statPerAcre: string;
    statMeters: string;
    statPlants: string;
    unitPerHa: (val: number) => string;
    unitPerM2: (val: number) => string;
    unitPerAcre: (val: number) => string;
    cancel: string;
    generate: string;
    reportDoneTitle: string;
    reportDoneBody: string;
    share: string;
    fieldData: string;
    ok: string;
  };
}

export const STRINGS: Record<Language, AppStrings> = {
  es: {
    appTitle: 'Plant Counting G&D',
    drawerEmail: 'mdelbuono@estudiogyd.com.ar',
    menu: {
      home: 'Inicio',
      help: 'Ayuda',
      info: 'Info',
      language: 'Idioma',
      logout: 'Cerrar sesión',
      back: 'Volver',
    },
    auth: {
      loginTitle: 'Iniciar sesión',
      registerTitle: 'Crear cuenta',
      email: 'E-mail',
      emailHelper: 'Por favor, ingrese su E-mail',
      password: 'Contraseña',
      passwordHelper: 'Por favor, ingrese su contraseña',
      login: 'Ingresar',
      register: 'Registrarme',
      forgotPassword: 'Recuperar contraseña',
      forgotPasswordBody:
        'La recuperación de contraseña va a estar disponible cuando conectemos el backend.',
      noAccount: '¿No tenés cuenta? Registrate',
      hasAccount: '¿Ya tenés cuenta? Ingresá',
      invalidCredentials: 'E-mail o contraseña incorrectos.',
      firstName: 'Nombre',
      firstNameHelper: 'Por favor, ingrese su nombre',
      lastName: 'Apellido',
      lastNameHelper: 'Por favor, ingrese su apellido',
      phone: 'Teléfono',
      phoneHelper: 'Teléfono: (+País) area - número',
      company: 'Empresa',
      companyHelper: 'Por favor, ingrese el nombre de su empresa',
      emailTaken: 'Ese e-mail ya está registrado.',
      demoHint: 'Usuario de prueba: demo@gyd.com / demo123',
      optional: 'opcional',
    },
    home: {
      title: 'Conteos anteriores',
      emptyTitle: 'Todavía no hay conteos',
      emptyBody: 'Cuando termines un conteo, va a aparecer acá.',
      newCount: 'Nuevo Conteo',
      lotLabel: (lote) => `Lote ${lote}`,
      openData: 'Abrir datos del conteo',
      noDataTitle: 'Sin archivo de datos',
      noDataBody: 'Este conteo no tiene un archivo de datos guardado.',
    },
    process: {
      setDistance: 'Ajustar Distancia',
      setReadingArea: 'Área de Lectura',
      setSize: 'Tamaño de Planta',
      startCamera: 'Iniciar Cámara\ny Calibrar',
      stopCamera: 'Detener la Cámara',
      count: 'Contar',
      finishCounting: 'Finalizar Conteo',
      cameraPermissionTitle: 'Permiso de cámara requerido',
      cameraPermissionBody: 'Habilitá el acceso a la cámara para iniciar la calibración y conteo.',
      grantPermission: 'Conceder permiso',
      openSettings: 'Abrir Ajustes',
      noCameraDevice: 'No se detectó cámara trasera en este dispositivo.',
      gpsLabel: (lat, lon) => `${lat.toFixed(6)}\n${lon.toFixed(6)}`,
      cameraIdleTitle: 'Cámara detenida',
      cameraIdleBody: 'Iniciá para encuadrar los surcos y calibrar distancia, área de lectura y tamaño.',
      plantsChip: 'plantas',
    },
    user: {
      companyHint: 'Empresa',
      companyHelper: 'Por favor, ingrese el nombre de su empresa',
      nameHint: 'Nombre y apellido',
      nameHelper: 'Por favor, ingrese su nombre completo',
      fieldHint: 'Nombre del campo',
      fieldHelper: 'Por favor, ingrese el nombre del campo',
      lotHint: 'Nombre o número de lote',
      lotHelper: 'Por favor, ingrese el nombre o número de lote',
      cropDefault: 'Cultivo',
      unitsDefault: 'Unidades',
      furrowHint: 'Distancia entre surcos (cm)',
      furrowHelper: 'Por favor, ingrese la distancia entre surcos [cm]',
      phoneHint: 'Teléfono',
      phoneHelper: 'Teléfono: (+País) area - número',
      emailHint: 'E-mail',
      emailHelper: 'Por favor, ingrese su E-mail',
      sectionOperator: 'Operador',
      sectionPlot: 'Parcela',
      sectionMeasure: 'Medición',
      sectionContact: 'Contacto',
      optional: 'opcional',
      validate: 'Validar datos',
      validated: 'Validado',
      report: 'Informe',
      continue: 'Continuar',
      crops: {
        corn: 'Maíz',
        soy: 'Soja',
        sunflower: 'Girasol',
        sorghum: 'Sorgo',
      },
      units: {
        hectares: 'Hectáreas',
        acres: 'Acres',
        sqMeters: 'Metros²',
      },
    },
    info: {
      title: 'Aplicación: Plant Counting G&D',
      body: 'Esta aplicación tiene como objetivo brindar una solución tecnológica para la tarea de conteo de plantas en surcos de una parcela particular.',
    },
    dialogs: {
      locatingTitle: 'Localizando...!',
      locatingBody: 'Se está obteniendo la localización GPS.',
      gpsWarnTitle: 'Advertencia!',
      gpsWarnBody: 'GPS no está disponible o no fue posible obtener la localización.',
      makeReportTitle: 'Generar el informe',
      makeReportBody: (unitText, totalM, countTotal) =>
        `Se computaron ${unitText}\n` +
        `Cantidad de metros recorridos: ${totalM.toFixed(2)}\n` +
        `Cantidad de plantas totales: ${countTotal}`,
      countedLead: (unitText) => `Se computaron ${unitText}.`,
      experimentalSpacing: (averageCm, cvPercent) =>
        `Experimental, todavía sin validar en el campo:\nEspaciamiento promedio: ${averageCm} cm\nCV: ${cvPercent}`,
      experimentalSpacingMissing:
        'Experimental: no hay plantas suficientes para calcular el espaciamiento.',
      experimentalDoubles: (count) =>
        `Experimental: ${count} ${count === 1 ? 'posible doble' : 'posibles dobles'} por tamaño.`,
      experimentalDoublesMissing:
        'Experimental: no hay plantas suficientes para buscar dobles por tamaño.',
      statPerHa: 'plantas / ha',
      statPerM2: 'plantas / m²',
      statPerAcre: 'plantas / acre',
      statMeters: 'metros',
      statPlants: 'plantas',
      unitPerHa: (val) => `${Math.round(val).toLocaleString('es-AR')} plantas por hectárea`,
      unitPerM2: (val) => `${Math.round(val).toLocaleString('es-AR')} plantas por metros²`,
      unitPerAcre: (val) => `${Math.round(val).toLocaleString('es-AR')} plantas por acre`,
      cancel: 'Cancelar',
      generate: 'Generar',
      reportDoneTitle: 'Informe generado',
      reportDoneBody: 'Se guardaron los datos procesados (.txt y .kml).',
      share: 'Compartir',
      fieldData: 'Datos',
      ok: 'OK',
    },
  },
  en: {
    appTitle: 'Plant Counting G&D',
    drawerEmail: 'mdelbuono@estudiogyd.com.ar',
    menu: {
      home: 'Home',
      help: 'Help',
      info: 'Info',
      language: 'Language',
      logout: 'Log out',
      back: 'Back',
    },
    auth: {
      loginTitle: 'Sign in',
      registerTitle: 'Create account',
      email: 'E-mail',
      emailHelper: 'Please, enter your E-mail',
      password: 'Password',
      passwordHelper: 'Please, enter your password',
      login: 'Sign in',
      register: 'Sign up',
      forgotPassword: 'Forgot password',
      forgotPasswordBody: 'Password recovery will be available once the backend is connected.',
      noAccount: "Don't have an account? Sign up",
      hasAccount: 'Already have an account? Sign in',
      invalidCredentials: 'Incorrect e-mail or password.',
      firstName: 'First name',
      firstNameHelper: 'Please, enter your first name',
      lastName: 'Last name',
      lastNameHelper: 'Please, enter your last name',
      phone: 'Telephone',
      phoneHelper: 'Telephone: (+Country) area - number',
      company: 'Company',
      companyHelper: 'Please, enter your Company name',
      emailTaken: 'That e-mail is already registered.',
      demoHint: 'Demo user: demo@gyd.com / demo123',
      optional: 'optional',
    },
    home: {
      title: 'Previous counts',
      emptyTitle: 'No counts yet',
      emptyBody: 'When you finish a count, it will show up here.',
      newCount: 'New Count',
      lotLabel: (lote) => `Lot ${lote}`,
      openData: 'Open count data',
      noDataTitle: 'No data file',
      noDataBody: 'This count has no saved data file.',
    },
    process: {
      setDistance: 'Set Distance',
      setReadingArea: 'Reading Area',
      setSize: 'Plant Size',
      startCamera: 'Start Camera\nand Setup',
      stopCamera: 'Stop Camera',
      count: 'Count',
      finishCounting: 'Finish Counting',
      cameraPermissionTitle: 'Camera permission required',
      cameraPermissionBody: 'Please grant camera access to start setup and counting.',
      grantPermission: 'Grant permission',
      openSettings: 'Open Settings',
      noCameraDevice: 'No back camera detected on this device.',
      gpsLabel: (lat, lon) => `${lat.toFixed(6)}\n${lon.toFixed(6)}`,
      cameraIdleTitle: 'Camera stopped',
      cameraIdleBody: 'Start to frame the furrows and set distance, reading area, and size.',
      plantsChip: 'plants',
    },
    user: {
      companyHint: 'Company',
      companyHelper: 'Please, enter your Company name',
      nameHint: 'Name and Surname',
      nameHelper: 'Please, enter your full name',
      fieldHint: 'Name of agricultural field',
      fieldHelper: 'Please, enter the name of the agricultural field',
      lotHint: 'Name or number of agricultural lot',
      lotHelper: 'Please, enter the name or number of agricultural lot',
      cropDefault: 'Crop Type',
      unitsDefault: 'Units',
      furrowHint: 'Distance between furrows (cm)',
      furrowHelper: 'Please, enter the distance between furrows [cm]',
      phoneHint: 'Telephone',
      phoneHelper: 'Telephone: (+Country) area - number',
      emailHint: 'E-mail',
      emailHelper: 'Please, enter your E-mail',
      sectionOperator: 'Operator',
      sectionPlot: 'Field',
      sectionMeasure: 'Measurement',
      sectionContact: 'Contact',
      optional: 'optional',
      validate: 'Validate data',
      validated: 'Validated',
      report: 'Report',
      continue: 'Continue',
      crops: {
        corn: 'Corn',
        soy: 'Soy',
        sunflower: 'Sunflower',
        sorghum: 'Sorghum',
      },
      units: {
        hectares: 'Hectares',
        acres: 'Acres',
        sqMeters: 'SqMeters',
      },
    },
    info: {
      title: 'Application: Plant Counting G&D',
      body: 'The objective of this app is to provide a technological solution for the task of counting crops in furrows in an agricultural plot.',
    },
    dialogs: {
      locatingTitle: 'Checking GPS...!',
      locatingBody: 'Retrieving GPS information.',
      gpsWarnTitle: 'Warning!',
      gpsWarnBody: 'GPS is not available or it was not possible to retrieve GPS location.',
      makeReportTitle: 'Generate the report',
      makeReportBody: (unitText, totalM, countTotal) =>
        `It were computed ${unitText}\n` +
        `Number of meters traveled: ${totalM.toFixed(2)}\n` +
        `Number of total plants: ${countTotal}`,
      countedLead: (unitText) => `Computed ${unitText}.`,
      experimentalSpacing: (averageCm, cvPercent) =>
        `Experimental, not yet checked in the field:\nAverage spacing: ${averageCm} cm\nCV: ${cvPercent}`,
      experimentalSpacingMissing:
        'Experimental: not enough plants to calculate spacing.',
      experimentalDoubles: (count) =>
        `Experimental: ${count} possible ${count === 1 ? 'double' : 'doubles'} by size.`,
      experimentalDoublesMissing:
        'Experimental: not enough plants to look for doubles by size.',
      statPerHa: 'plants / ha',
      statPerM2: 'plants / m²',
      statPerAcre: 'plants / acre',
      statMeters: 'meters',
      statPlants: 'plants',
      unitPerHa: (val) => `${Math.round(val).toLocaleString('en-US')} plants per hectare`,
      unitPerM2: (val) => `${Math.round(val).toLocaleString('en-US')} plants per sq m`,
      unitPerAcre: (val) => `${Math.round(val).toLocaleString('en-US')} plants per acre`,
      cancel: 'Cancel',
      generate: 'Generate',
      reportDoneTitle: 'Report generated',
      reportDoneBody: 'The processed data was saved (.txt and .kml).',
      share: 'Share',
      fieldData: 'Data',
      ok: 'OK',
    },
  },
};
