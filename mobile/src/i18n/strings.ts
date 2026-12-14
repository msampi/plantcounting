import type { CropKey, Language, UnitKey } from '../types/app';

export interface AppStrings {
  appTitle: string;
  drawerEmail: string;
  menu: {
    info: string;
    user: string;
    process: string;
    language: string;
    exit: string;
  };
  process: {
    setDistance: string;
    setSize: string;
    startCamera: string;
    stopCamera: string;
    count: string;
    finishCounting: string;
    cameraPermissionTitle: string;
    cameraPermissionBody: string;
    grantPermission: string;
    noCameraDevice: string;
    gpsLabel: (lat: number, lon: number) => string;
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
    validate: string;
    validated: string;
    report: string;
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
    unitPerHa: (val: number) => string;
    unitPerM2: (val: number) => string;
    unitPerAcre: (val: number) => string;
    cancel: string;
    generate: string;
    reportDoneTitle: string;
    reportDoneBody: string;
    share: string;
    ok: string;
  };
}

export const STRINGS: Record<Language, AppStrings> = {
  es: {
    appTitle: 'Plant Counting G&D',
    drawerEmail: 'mdelbuono@estudiogyd.com.ar',
    menu: {
      info: 'Info',
      user: 'Usuario',
      process: 'Procesar',
      language: 'Idioma',
      exit: 'Salir',
    },
    process: {
      setDistance: 'Ajustar Distancia',
      setSize: 'Ajustar Tamaño',
      startCamera: 'Iniciar Cámara\ny Calibrar',
      stopCamera: 'Detener la Cámara',
      count: 'Contar',
      finishCounting: 'Finalizar Conteo',
      cameraPermissionTitle: 'Permiso de cámara requerido',
      cameraPermissionBody: 'Habilitá el acceso a la cámara para iniciar la calibración y conteo.',
      grantPermission: 'Conceder permiso',
      noCameraDevice: 'No se detectó cámara trasera en este dispositivo.',
      gpsLabel: (lat, lon) => `Latitud: ${lat.toFixed(6)}\nLongitud: ${lon.toFixed(6)}`,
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
      furrowHint: 'Distancia entre surcos [centímetros]',
      furrowHelper: 'Por favor, ingrese la distancia entre surcos [cm]',
      phoneHint: 'Teléfono',
      phoneHelper: 'Teléfono: (+País) area - número',
      emailHint: 'E-mail',
      emailHelper: 'Por favor, ingrese su E-mail',
      validate: 'Validar datos',
      validated: 'VALIDADO',
      report: 'Informe',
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
      body:
        'Esta aplicación tiene como objetivo\n' +
        'brindar una solución tecnológica para\n' +
        'la tarea de conteo de plantas en\n' +
        'surcos de una parcela particular.',
    },
    dialogs: {
      locatingTitle: 'Localizando...!',
      locatingBody: 'Se está obteniendo la localización GPS.',
      gpsWarnTitle: 'Advertencia!',
      gpsWarnBody: 'GPS no está disponible o no fue posible obtener la localización.',
      makeReportTitle: 'Generar el informe?',
      makeReportBody: (unitText, totalM, countTotal) =>
        `Se computaron ${unitText}\n` +
        `Cantidad de metros recorridos: ${totalM.toFixed(2)}\n` +
        `Cantidad de plantas totales: ${countTotal}`,
      unitPerHa: (val) => `${Math.round(val)} plantas por hectárea`,
      unitPerM2: (val) => `${Math.round(val)} plantas por metros²`,
      unitPerAcre: (val) => `${Math.round(val)} plantas por acre`,
      cancel: 'CANCELAR',
      generate: 'GENERAR',
      reportDoneTitle: 'Informe Generado!',
      reportDoneBody: 'Se guardaron los datos procesados (.txt y .kml).',
      share: 'COMPARTIR',
      ok: 'OK',
    },
  },
  en: {
    appTitle: 'Plant Counting G&D',
    drawerEmail: 'mdelbuono@estudiogyd.com.ar',
    menu: {
      info: 'Info',
      user: 'User',
      process: 'Process',
      language: 'Language',
      exit: 'Exit',
    },
    process: {
      setDistance: 'Set Distance',
      setSize: 'Set Size',
      startCamera: 'Start Camera\nand Setup',
      stopCamera: 'Stop Camera',
      count: 'Count',
      finishCounting: 'Finish Counting',
      cameraPermissionTitle: 'Camera permission required',
      cameraPermissionBody: 'Please grant camera access to start setup and counting.',
      grantPermission: 'Grant permission',
      noCameraDevice: 'No back camera detected on this device.',
      gpsLabel: (lat, lon) => `Latitude: ${lat.toFixed(6)}\nLongitude: ${lon.toFixed(6)}`,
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
      furrowHint: 'Distance between furrows [centimeters]',
      furrowHelper: 'Please, enter the distance between furrows [cm]',
      phoneHint: 'Telephone',
      phoneHelper: 'Telephone: (+Country) area - number',
      emailHint: 'E-mail',
      emailHelper: 'Please, enter your E-mail',
      validate: 'Validate data',
      validated: 'VALIDATED',
      report: 'Report',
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
      body:
        'The objective of this App is\n' +
        'to provide a technological solution\n' +
        'for the task of counting crops in\n' +
        'furrows in a agricultural plot.',
    },
    dialogs: {
      locatingTitle: 'Checking GPS...!',
      locatingBody: 'Retrieving GPS information.',
      gpsWarnTitle: 'Warning!',
      gpsWarnBody: 'GPS is not available or it was not possible to retrieve GPS location.',
      makeReportTitle: 'Make the report?',
      makeReportBody: (unitText, totalM, countTotal) =>
        `It were computed ${unitText}\n` +
        `Number of meters traveled: ${totalM.toFixed(2)}\n` +
        `Number of total plants: ${countTotal}`,
      unitPerHa: (val) => `${Math.round(val)} plants per hectare`,
      unitPerM2: (val) => `${Math.round(val)} plants per SqMeters`,
      unitPerAcre: (val) => `${Math.round(val)} plants per acres`,
      cancel: 'CANCEL',
      generate: 'GENERATE',
      reportDoneTitle: 'Report was generated!',
      reportDoneBody: 'The processed data was saved (.txt and .kml).',
      share: 'SHARE',
      ok: 'OK',
    },
  },
};
