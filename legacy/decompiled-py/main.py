# decompyle3 version 3.9.3
# Python bytecode version base 3.8.0 (3413)
# Decompiled from: Python 3.14.7 (main, Aug  5 2026, 10:29:49) [Clang 21.0.0 (clang-2100.1.1.101)]
# Embedded file name: /home/marcelo/Descargas/kivy/programs/.buildozer/android/app/main.py
# Compiled at: 2022-10-25 12:07:41
# Size of source mod 2**32: 35537 bytes
from kivy.lang import Builder
from kivy.utils import platform
from AndroidCam import AndroidCamera
from kivy.clock import Clock
from kivymd.app import MDApp
from kivymd.theming import ThemableBehavior
from kivymd.uix.boxlayout import MDBoxLayout
from kivymd.uix.list import OneLineIconListItem, MDList
from kivymd.uix.dialog import MDDialog
from kivymd.uix.button import MDFlatButton
from kivymd.uix.button import MDRaisedButton
from kivy.properties import StringProperty, ListProperty, BooleanProperty
from kivy.core.window import Window
from kivy.uix.boxlayout import BoxLayout
import os
from plyer import gps

class Content(MDBoxLayout):
    pass


class ContentNavigationDrawer(MDBoxLayout):
    pass


class ItemDrawer(OneLineIconListItem):
    icon = StringProperty()
    text_color = ListProperty((0, 0, 0, 1))


class DrawerList(ThemableBehavior, MDList):

    def set_color_item(self, instance_item):
        for item in self.children:
            if item.text_color == self.theme_cls.primary_color:
                item.text_color = self.theme_cls.text_color
                break
            instance_item.text_color = self.theme_cls.primary_color


class CustomDropDown(BoxLayout):
    state = BooleanProperty(False)


class AppConteo(MDApp):
    distBarras = 0

    def request_android_permissions(self):
        from android.permissions import request_permissions, Permission
        request_permissions([Permission.ACCESS_COARSE_LOCATION,
         Permission.ACCESS_FINE_LOCATION,
         Permission.WRITE_EXTERNAL_STORAGE,
         Permission.READ_EXTERNAL_STORAGE,
         Permission.INTERNET,
         Permission.CAMERA])

    def build(self):
        if platform == "android":
            print("createch APK: Android detected. Requesting permissions")
            self.request_android_permissions()
        self.title = "Plant Counting G&D"
        self.theme_cls.primary_palette = "Green"
        self.theme_cls.primary_hue = "600"
        self.lat = 0
        self.lon = 0
        self._band_language = True
        if platform == "android":
            _ppal_dir = "/sdcard/ConteoGyD"
        else:
            _ppal_dir = "ConteoGyD"
        if not os.path.exists(_ppal_dir):
            os.mkdir(_ppal_dir)
        _config_dir = _ppal_dir + "/Configuracion"
        if not os.path.exists(_config_dir):
            os.mkdir(_config_dir)
        self._reporte_dir = _ppal_dir + "/Reportes"
        if not os.path.exists(self._reporte_dir):
            os.mkdir(self._reporte_dir)
        self._kml_dir = _ppal_dir + "/Ubicaciones"
        if not os.path.exists(self._kml_dir):
            os.mkdir(self._kml_dir)
        _config_ini = "Metadata.ini"
        self.file_ini = _config_dir + "/" + _config_ini
        _config_iniVal = "ConfigValues.ini"
        self.file_ini_Val = _config_dir + "/" + _config_iniVal
        Window.softinput_mode = "below_target"
        self.dicc_itemS = {
          'Cultivo': "Crop Type",
          'Soja': "Soy",
          'Sorgo': "Sorghum",
          'Maíz': "Corn",
          'Girasol': "Sunflower",
          'Unidades': "Units",
          'Hectáreas': "Hectares",
          'Acres': "Acres",
          'Metros': "SqMeters"}
        self.dicc_itemE = {
          'Crop Type': "Cultivo",
          'Soy': "Soja",
          'Sorghum': "Sorgo",
          'Corn': "Maíz",
          'Sunflower': "Girasol",
          'Units': "Unidades",
          'Hectares': "Hectáreas",
          'Acres': "Acres",
          'Meters': "Metros²"}
        return Builder.load_file("Conteo.kv")

    def on_pause(self):
        if platform == "android":
            if gps is not None:
                gps.stop()
            MDApp.stop(self)
            return False

    def on_stop(self):
        MDApp.stop(self)
        return False

    def exitApp(self):
        if platform == "android":
            if gps is not None:
                gps.stop()
        MDApp.stop(self)

    def on_start(self):
        self.icons_itemS = {
          'information': "Info",
          'account': "Usuario",
          'desktop-classic': "Procesar",
          './En2Sp02.png': "Idioma",
          'exit-to-app': "Salir"}
        self.icons_itemE = {
          'information': "Info",
          'account': "User",
          'desktop-classic': "Process",
          './En2Sp02.png': "Language",
          'exit-to-app': "Exit"}
        for icon_name in self.icons_itemS.keys():
            self.root.ids.content_drawer.ids.md_list.add_widget(ItemDrawer(icon=icon_name, text=(self.icons_itemS[icon_name])))

        self.root.ids.id_dropdown_cultivo.dismiss()
        self.root.ids.id_dropdown_metrics.dismiss()
        if os.path.exists(self.file_ini):
            self._carga_ini()

    def clickMenu(self, menutext):
        self.root.ids.nav_drawer.set_state("close")
        if menutext == "Salir" or menutext == "Exit":
            self.exitApp()
        if menutext == "Info":
            self.root.ids.id_SM.current = "Info"
        if menutext == "Procesar" or menutext == "Process":
            self.root.ids.id_SM.current = "Procesar"
        if menutext == "Usuario" or menutext == "User":
            self.root.ids.id_SM.current = "Usuario"
        if menutext == "Idioma" or menutext == "Language":
            self._band_language = not self._band_language
            self.changeLang()

    def changeLang(self):
        _nro_menues = len(self.icons_itemS) - 1
        for i in range(_nro_menues + 1):
            _icon = self.root.ids.content_drawer.ids.md_list.children[_nro_menues - i].icon
            if self._band_language == True:
                self.root.ids.content_drawer.ids.md_list.children[_nro_menues - i].text = self.icons_itemS[_icon]
            else:
                self.root.ids.content_drawer.ids.md_list.children[_nro_menues - i].text = self.icons_itemE[_icon]

        if self._band_language == True:
            self.root.ids.id_btn_calibrar.text = "Iniciar Cámara\ny Calibrar"
            if AndroidCamera._contar:
                self.root.ids.id_btn_contar.text = "Finalizar Conteo"
            else:
                self.root.ids.id_btn_contar.text = "Contar"
            self.root.ids.id_text_empresa.hint_text = "Empresa"
            self.root.ids.id_text_empresa.helper_text = "Por favor, ingrese el nombre de su empresa"
            self.root.ids.id_text_nombre.hint_text = "Nombre y apellido"
            self.root.ids.id_text_nombre.helper_text = "Por favor, ingrese su nombre completo"
            self.root.ids.id_text_telefono.hint_text = "Teléfono"
            self.root.ids.id_text_telefono.helper_text = "Teléfono: (+País) area - número"
            self.root.ids.id_text_mail.hint_text = "E-mail"
            self.root.ids.id_text_mail.helper_text = "Por favor, ingrese su E-mail"
            self.root.ids.id_text_campo.hint_text = "Nombre del campo"
            self.root.ids.id_text_campo_helper_text = "Por favor, ingrese el nombre del campo"
            self.root.ids.id_text_lote.hint_text = "Nombre o número de lote"
            self.root.ids.id_text_lote.helper_text = "Por favor, ingrese el nombre o número de lote"
            self.root.ids.id_btn_cultivo.text = self.dicc_itemE[self.root.ids.id_btn_cultivo.text]
            self.root.ids.id_btn_metrics.text = self.dicc_itemE[self.root.ids.id_btn_metrics.text]
            self.root.ids.id_btn_cult_soja.text = "Soja"
            self.root.ids.id_btn_cult_corn.text = "Maíz"
            self.root.ids.id_btn_cult_sorgo.text = "Sorgo"
            self.root.ids.id_btn_cult_girasol.text = "Girasol"
            self.root.ids.id_btn_met_hect.text = "Hectáreas"
            self.root.ids.id_btn_met_acres.text = "Acres"
            self.root.ids.id_btn_met_metros.text = "Metros²"
            self.root.ids.id_text_surco.hint_text = "Distancia entre surcos [centímetros]"
            self.root.ids.id_text_surco.helper_text = "Por favor, ingrese la distancia entre surcos [cm]"
            if self.root.ids.id_btn_validar.text == "Validate data":
                self.root.ids.id_btn_validar.text = "Validar datos"
            else:
                self.root.ids.id_btn_validar.text = "Validado"
            self.root.ids.id_btn_Informe.text = "Informe"
            self.root.ids.id_title_info.text = "Aplicación: Plant Counting G&D"
            self.root.ids.id_label_info.text = "Esta aplicación tiene como objetivo\nbrindar una solución tecnológica para\nla tarea de conteo de plantas en\nsurcos de una parcela particular."
            self.root.ids.id_label_dist.text = "Ajustar Distancia"
            self.root.ids.id_label_size.text = "Ajustar Tamaño"
        else:
            try:
                self.root.ids.id_btn_calibrar.text = "Start Camera\nand Setup"
                if AndroidCamera._contar:
                    self.root.ids.id_btn_contar.text = "Finish Counting"
                else:
                    self.root.ids.id_btn_contar.text = "Count"
                self.root.ids.id_text_empresa.hint_text = "Company"
                self.root.ids.id_text_empresa.helper_text = "Please, enter your Company name"
                self.root.ids.id_text_nombre.hint_text = "Name and Surname"
                self.root.ids.id_text_nombre.helper_text = "Please, enter your full name"
                self.root.ids.id_text_telefono.hint_text = "Telephone"
                self.root.ids.id_text_telefono.helper_text = "Telephone: (+Country) area - number"
                self.root.ids.id_text_mail.hint_text = "E-mail"
                self.root.ids.id_text_mail.helper_text = "Please, enter your E-mail"
                self.root.ids.id_text_campo.hint_text = "Name of agricultural field"
                self.root.ids.id_text_campo.helper_text = "Please, enter the name of the agricultural field"
                self.root.ids.id_text_lote.hint_text = "Name or number of agricultural lot"
                self.root.ids.id_text_lote.helper_text = "Please, enter the name or number of agricultural lot"
                self.root.ids.id_btn_cultivo.text = self.dicc_itemS[self.root.ids.id_btn_cultivo.text]
                self.root.ids.id_btn_metrics.text = self.dicc_itemS[self.root.ids.id_btn_metrics.text]
                self.root.ids.id_btn_cult_soja.text = "Soy"
                self.root.ids.id_btn_cult_corn.text = "Corn"
                self.root.ids.id_btn_cult_sorgo.text = "Sorghum"
                self.root.ids.id_btn_cult_girasol.text = "Sunflower"
                self.root.ids.id_btn_met_hect.text = "Hectares"
                self.root.ids.id_btn_met_acres.text = "Acres"
                self.root.ids.id_btn_met_metros.text = "SqMeters"
                self.root.ids.id_text_surco.hint_text = "Distance between furrows [centimeters]"
                self.root.ids.id_text_surco.helper_text = "Please, enter the distance between furrows [cm]"
                if self.root.ids.id_btn_validar.text == "Validar datos":
                    self.root.ids.id_btn_validar.text = "Validate data"
                else:
                    self.root.ids.id_btn_validar.text = "Validated"
                self.root.ids.id_btn_Informe.text = "Report"
                self.root.ids.id_title_info.text = "Application: Plant Counting G&D"
                self.root.ids.id_label_info.text = "The objective of this App is\nto provide a technological solution\nfor the task of counting crops in\nfurrows in a agricultural plot."
                self.root.ids.id_label_dist.text = "Set Distance"
                self.root.ids.id_label_size.text = "Set Size"
            except:
                pass

    def get_locations(self, **kwargs):
        self.lat = float(kwargs["lat"])
        self.lon = float(kwargs["lon"])
        gps.stop()
        self.root.ids.id_lab_gps.text = "Latitud: " + "{:.6f}".format(self.lat) + "\nLongitud: " + "{:.6f}".format(self.lon)

    def activateGPS(self):
        try:
            gps.configure(on_location=(self.get_locations))
            gps.start(1000, 0)
            if self._band_language:
                self.dialog_info("Localizando...!", "Se está obteniendo la localización GPS.")
            else:
                self.dialog_info("Checking GPS...!", "Retrieving GPS information.")
            Clock.schedule_once(self.closeDialog_info, 2)
        except NotImplementedError:
            if self._band_language:
                self.dialog_info("Advertencia!", "GPS no está disponible o no fue posible obtener la localización.")
            else:
                self.dialog_info("Warning!", "GPS is not available or it was not possible to retrieve GPS location.")
            Clock.schedule_once(self.closeDialog_info, 2)

    def validarCampos(self):
        if self.root.ids.id_text_nombre.text == "":
            self.root.ids.id_text_nombre.focus = True
            self.root.ids.id_text_nombre.focus = False
            return
        if self.root.ids.id_text_empresa.text == "":
            self.root.ids.id_text_empresa.focus = True
            self.root.ids.id_text_empresa.focus = False
            return
        if self.root.ids.id_text_campo.text == "":
            self.root.ids.id_text_campo.focus = True
            self.root.ids.id_text_campo.focus = False
            return
        if self.root.ids.id_text_lote.text == "":
            self.root.ids.id_text_lote.focus = True
            self.root.ids.id_text_lote.focus = False
            return
        if self.root.ids.id_btn_cultivo.text == "Cultivo" or self.root.ids.id_btn_cultivo.text == "Crop Type":
            self.root.ids.id_btn_cultivo.md_bg_color = (1, 0, 0, 1)
            return
        self.root.ids.id_btn_cultivo.md_bg_color = (0.263, 0.627, 0.278, 1)
        if self.root.ids.id_btn_metrics.text == "Unidades" or self.root.ids.id_btn_metrics.text == "Units":
            self.root.ids.id_btn_metrics.md_bg_color = (1, 0, 0, 1)
            return
        self.root.ids.id_btn_metrics.md_bg_color = (0.263, 0.627, 0.278, 1)
        if self.root.ids.id_text_surco.text == "":
            self.root.ids.id_text_surco.focus = True
            self.root.ids.id_text_surco.focus = False
            return
        if self._band_language == True:
            self.root.ids.id_btn_validar.text = "VALIDADO"
        else:
            self.root.ids.id_btn_validar.text = "VALIDATED"
        self.root.ids.id_btn_validar.disabled = True
        self.distEntreSurcosCM = int(self.root.ids.id_text_surco.text)
        if not os.path.exists(self.file_ini):
            try:
                SalidaTXT = open(self.file_ini, "w")
                if not self.root.ids.id_text_empresa.text == "":
                    SalidaTXT.write("Nombre de la Empresa: " + self.root.ids.id_text_empresa.text + "\n")
                if not self.root.ids.id_text_nombre.text == "":
                    SalidaTXT.write("Nombre del Usuario: " + self.root.ids.id_text_nombre.text + "\n")
                if not self.root.ids.id_text_campo.text == "":
                    SalidaTXT.write("Nombre del campo: " + self.root.ids.id_text_campo.text + "\n")
                if not self.root.ids.id_text_lote.text == "":
                    SalidaTXT.write("Nombre del lote: " + self.root.ids.id_text_lote.text + "\n")
                if not self.root.ids.id_text_mail.text == "":
                    SalidaTXT.write("E-mail de contacto: " + self.root.ids.id_text_mail.text + "\n")
                if not self.root.ids.id_text_telefono.text == "":
                    SalidaTXT.write("Telefono de contacto: " + self.root.ids.id_text_telefono.text + "\n")
                SalidaTXT.close()
            except:
                pass

        self.root.ids.id_SM.current = "Procesar"

    def _carga_ini(self):
        try:
            _arch_ini = open(self.file_ini, "r")
            a = {}
            for linea in _arch_ini:
                (_campo, _contenido) = linea.split(": ")
                a[str(_campo)] = _contenido[:-1]

            if a.get("Nombre de la Empresa") is not None:
                self.root.ids.id_text_empresa.text = a["Nombre de la Empresa"]
            if a.get("Nombre del Usuario") is not None:
                self.root.ids.id_text_nombre.text = a["Nombre del Usuario"]
            if a.get("Nombre del campo") is not None:
                self.root.ids.id_text_campo.text = a["Nombre del campo"]
            if a.get("Nombre del lote") is not None:
                self.root.ids.id_text_lote.text = a["Nombre del lote"]
            if a.get("E-mail de contacto") is not None:
                self.root.ids.id_text_mail.text = a["E-mail de contacto"]
            if a.get("Telefono de contacto") is not None:
                self.root.ids.id_text_telefono.text = a["Telefono de contacto"]
            if a.get("Unidades") is not None:
                self.root.ids.id_btn_metrics.text = a["Unidades"]
        except:
            pass

        try:
            _arch_ini = open(self.file_ini_Val, "r")
            a = {}
            for linea in _arch_ini:
                (_campo, _contenido) = linea.split(":")
                a[str(_campo)] = _contenido[:-1]

            if a.get("Size") is not None:
                self.root.ids.id_slider_size.value = a["Size"]
            if a.get("Distance") is not None:
                self.root.ids.id_slider_centros.value = a["Distance"]
            if a.get("Unidades") is not None:
                self.root.ids.id_btn_metrics.text = a["Unidades"]
            if a.get("Distancia entre surcos") is not None:
                self.root.ids.id_text_surco.text = a["Distancia entre surcos"]
        except:
            pass

    def generarInforme(self):
        import datetime
        hoy = str(datetime.date.today())
        _reporte_txt = hoy + "-Reportes.txt"
        _reporte_kml = hoy + "-Reportes.kml"
        self.file = self._reporte_dir + "/" + _reporte_txt
        self.fileKML = self._kml_dir + "/" + _reporte_kml
        if not os.path.exists(self.file):
            try:
                SalidaTXT = open(self.file, "w")
                SalidaTXT.write("** Informes de Conteos realizados **\n\n")
                SalidaTXT.close()
            except:
                pass

        try:
            SalidaTXT = open(self.file, "a")
            SalidaTXT.write("Nombre de la Empresa: " + self.root.ids.id_text_empresa.text + "\n")
            SalidaTXT.write("Nombre del Usuario: " + self.root.ids.id_text_nombre.text + "\n")
            SalidaTXT.write("Nombre del campo: " + self.root.ids.id_text_campo.text + "\n")
            SalidaTXT.write("Nombre del lote: " + self.root.ids.id_text_lote.text + "\n")
            SalidaTXT.write("Localización GPS (LAT, LONG): " + str(self.lat) + ", " + str(self.lon) + "\n")
            SalidaTXT.write("Tipo de cultivo: " + self.root.ids.id_btn_cultivo.text + "\n")
            SalidaTXT.write("Unidad de cálculo: " + self.root.ids.id_btn_metrics.text + "\n")
            SalidaTXT.write("Distancia entre surcos: " + self.root.ids.id_text_surco.text + " centímetros\n")
            SalidaTXT.write("Cantidad de Plantas total: " + str(self.root.ids.id_cam.countTotal) + "\n")
            SalidaTXT.write("Cantidad de metros totales: " + "{:.2f}".format(self.root.ids.id_cam.totalM) + " metros\n")
            if self.root.ids.id_btn_metrics.text == "Hectares" or self.root.ids.id_btn_metrics.text == "Hectáreas":
                SalidaTXT.write("Cantidad de Plantas por Hectárea: " + "{:.0f}".format(self.root.ids.id_cam.cantidad_total_xhect) + "\n")
                _Unid_p_KML = "Unidades/hectarea: " + "{:.0f}".format(self.root.ids.id_cam.cantidad_total_xhect)
            if self.root.ids.id_btn_metrics.text == "Metros²" or self.root.ids.id_btn_metrics.text == "SqMeters":
                SalidaTXT.write("Cantidad de Plantas por Metros²: " + "{:.0f}".format(self.root.ids.id_cam.densidadM2) + "\n")
                _Unid_p_KML = "Unidades/metros²: " + "{:.0f}".format(self.root.ids.id_cam.densidadM2)
            if self.root.ids.id_btn_metrics.text == "Acres":
                SalidaTXT.write("Cantidad de Plantas por Acre: " + "{:.0f}".format(self.root.ids.id_cam.densidadAcre) + "\n")
                _Unid_p_KML = "Unidades/acres: " + "{:.0f}".format(self.root.ids.id_cam.densidadAcre)
            SalidaTXT.write("Fecha del conteo: " + str(datetime.datetime.now()) + "\n")
            SalidaTXT.write("E-mail de contacto: " + self.root.ids.id_text_mail.text + "\n")
            SalidaTXT.write("Teléfono de contacto: " + self.root.ids.id_text_telefono.text + "\n\n")
            SalidaTXT.close()
            if self._band_language == True:
                self.dialog_info("Informe Generado!", "Se guardaron los datos procesados.", "ok")
            else:
                self.dialog_info("Report was generated!", "The processed data was saved.", "ok")
            self.root.ids.id_SM.current = "Procesar"
        except:
            pass
        else:
            from pykml.factory import KML_ElementMaker as KML
            from lxml import etree
            from pykml import parser
            if not os.path.exists(self.fileKML):
                try:
                    outfile = open(self.fileKML, "w")
                    doc = KML.kml(KML.Document(KML.Name("Reportes de Conteo")))
                    outfile.write(etree.tostring(doc, encoding="unicode", pretty_print=True))
                    outfile.close()
                except:
                    pass

            try:
                with open(self.fileKML) as f:
                    doc = parser.parse(f)
                    root = doc.getroot()
                    _name = self.root.ids.id_text_campo.text + " - " + self.root.ids.id_text_lote.text
                    _desc = "Empresa: " + self.root.ids.id_text_empresa.text + " - " + "Campo: " + self.root.ids.id_text_campo.text + " - " + "Lote: " + self.root.ids.id_text_lote.text + " - " + "Cultivo: " + self.root.ids.id_btn_cultivo.text + " - " + _Unid_p_KML
                    pm = KML.Placemark(KML.name(_name), KML.description(_desc), KML.Point(KML.coordinates(str(self.lon) + "," + str(self.lat))))
                    root.Document.append(pm)
                    outfile = open(self.fileKML, "w")
                    outfile.write(etree.tostring(doc, encoding="unicode", pretty_print=True))
                    outfile.close()
            except:
                pass
            else:
                try:
                    SalidaTXT = open(self.file_ini_Val, "w")
                    SalidaTXT.write("Size:" + str(self.root.ids.id_slider_size.value) + "\n")
                    SalidaTXT.write("Distance:" + str(self.root.ids.id_slider_centros.value) + "\n")
                    SalidaTXT.write("Unidades:" + str(self.root.ids.id_btn_metrics.text) + "\n")
                    SalidaTXT.write("Distancia entre surcos:" + self.root.ids.id_text_surco.text + "\n")
                    SalidaTXT.close()
                except:
                    pass
                else:
                    self.root.ids.id_cam._reset = True
                    self.root.ids.id_btn_Informe.disabled = True

    def dialog_info(self, titulo, texto, boton=None):
        if boton is None:
            self.dialog_C = MDDialog(title=titulo,
              text=texto,
              content_cls=(Content()))
        else:
            self.dialog_C = MDDialog(title=titulo,
              text=texto,
              content_cls=(Content()),
              buttons=[
             MDRaisedButton(text="OK",
               text_color=(1, 1, 1, 1),
               on_release=(self.closeDialog_info))])
        self.dialog_C.open()

    def closeDialog_info(self, inst):
        self.dialog_C.dismiss()

    def calibrarSeg(self):
        if self.root.ids.id_btn_validar.text == "Validar datos" or self.root.ids.id_btn_validar.text == "Validate data":
            self.root.ids.id_SM.current = "Usuario"
        else:
            self.root.ids.id_cam.play = not self.root.ids.id_cam.play
            self.root.ids.id_btn_contar.disabled = not self.root.ids.id_btn_contar.disabled
            self.root.ids.id_slider_centros.disabled = not self.root.ids.id_slider_centros.disabled
            self.root.ids.id_slider_size.disabled = not self.root.ids.id_slider_size.disabled
            if not self.root.ids.id_cam.play:
                self.root.ids.id_cam.texture = None
                if self._band_language == True:
                    self.root.ids.id_btn_calibrar.text = "Iniciar Cámara\ny Calibrar"
                    self.root.ids.id_btn_contar.text = "Contar"
                else:
                    self.root.ids.id_btn_calibrar.text = "Start Camera\nand Setup"
                    self.root.ids.id_btn_contar.text = "Count"
                self.root.ids.id_lab_gps.text = ""
            else:
                self.AjustarDistancia()
                self.AjustarBlob()
                if platform == "android":
                    self.activateGPS()
                if self._band_language == True:
                    self.root.ids.id_btn_calibrar.text = "Detener la Cámara"
                else:
                    self.root.ids.id_btn_calibrar.text = "Stop Camera"

    def resetVB(self, _a):
        self.root.ids.id_cam._reset = True

    def save_report_dialog(self, _title, _text, _btn1, _btn2):
        self.dialog_Report = MDDialog(title=_title,
          text=_text,
          auto_dismiss=False,
          buttons=[
         MDFlatButton(text=_btn1,
           theme_text_color="Custom",
           text_color=(self.theme_cls.primary_color),
           on_press=(self.resetVB),
           on_release=(self.closedialog_Report)),
         MDRaisedButton(text=_btn2,
           text_color=(1, 1, 1, 1),
           on_release=(self.onButtonPress))])
        self.dialog_Report.open()

    def closedialog_Report(self, inst):
        self.dialog_Report.dismiss()

    def onButtonPress(self, inst):
        self.closedialog_Report(inst)
        self.root.ids.id_btn_Informe.disabled = False
        self.root.ids.id_SM.current = "Usuario"

    def contarSeg(self):
        AndroidCamera._contar = not AndroidCamera._contar
        self.root.ids.id_slider_centros.disabled = not self.root.ids.id_slider_centros.disabled
        self.root.ids.id_slider_size.disabled = not self.root.ids.id_slider_size.disabled
        if self._band_language:
            if AndroidCamera._contar:
                self.root.ids.id_btn_contar.text = "Finalizar Conteo"
            else:
                self.root.ids.id_btn_contar.text = "Contar"
        elif AndroidCamera._contar:
            self.root.ids.id_btn_contar.text = "Finish Counting"
        else:
            self.root.ids.id_btn_contar.text = "Count"
        if not AndroidCamera._contar:
            self.root.ids.id_btn_calibrar.disabled = False
            if self._band_language == True:
                if self.root.ids.id_btn_metrics.text == "Hectáreas":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.cantidad_total_xhect) + " plantas por hectárea\n"
                if self.root.ids.id_btn_metrics.text == "Metros²":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.densidadM2) + " plantas por metros²\n"
                if self.root.ids.id_btn_metrics.text == "Acres":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.densidadAcre) + " plantas por acre\n"
                self.save_report_dialog("Generar el informe?", "Se computaron " + _Unid_p_dialog + "Cantidad de metros recorridos: " + "{:.2f}".format(self.root.ids.id_cam.totalM) + "\n" + "Cantidad de plantas totales: " + str(self.root.ids.id_cam.countTotal), "CANCELAR", "GENERAR")
            else:
                if self.root.ids.id_btn_metrics.text == "Hectares":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.cantidad_total_xhect) + " plants per hectare\n"
                if self.root.ids.id_btn_metrics.text == "SqMeters":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.densidadM2) + " plants per SqMeters\n"
                if self.root.ids.id_btn_metrics.text == "Acres":
                    _Unid_p_dialog = "{:.0f}".format(self.root.ids.id_cam.densidadAcre) + " plants per acres\n"
                self.save_report_dialog("Make the report?", "It were computed " + _Unid_p_dialog + "Number of meters traveled: " + "{:.2f}".format(self.root.ids.id_cam.totalM) + "\n" + "Number of total plants: " + str(self.root.ids.id_cam.countTotal), "CANCEL", "GENERATE")
        else:
            self.root.ids.id_btn_calibrar.disabled = True

    def AjustarDistancia(self):
        AndroidCamera._distBarras = self.root.ids.id_slider_centros.value_normalized

    def AjustarBlob(self):
        AndroidCamera._areaBlob = self.root.ids.id_slider_size.value


if __name__ == "__main__":
    AppConteo().run()
