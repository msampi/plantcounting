# decompyle3 version 3.9.3
# Python bytecode version base 3.8.0 (3413)
# Decompiled from: Python 3.14.7 (main, Aug  5 2026, 10:29:49) [Clang 21.0.0 (clang-2100.1.1.101)]
# Embedded file name: /home/marcelo/Descargas/kivy/programs/.buildozer/android/app/AndroidCam.py
# Compiled at: 2022-10-25 12:07:41
# Size of source mod 2**32: 3470 bytes
from kivy.uix.camera import Camera
from kivy.properties import NumericProperty
import cv2, numpy as np
from pdi import PDI

class AndroidCamera(Camera):
    camera_resolution = (640, 480)
    Procesador = PDI(640, 480)
    _contar = False
    _reset = False
    _distBarras = 0.5
    _areaBlob = 0.5
    countTotal = NumericProperty(0)
    totalM = NumericProperty(0)
    cantidad_total_xhect = NumericProperty(0)
    densidadM2 = NumericProperty(0)
    densidadAcre = NumericProperty(0)

    def build(self):
        self.Procesador.build(self.camera_resolution[0], self.camera_resolution[1])

    def resetVbles(self):
        self.countTotal = 0
        self.totalM = 0
        self.cantidad_total_xhect = 0
        self.densidadM2 = 0
        self.densidadAcre = 0
        self.Procesador.countTotal = 0
        self.Procesador.totalM = 0.0
        self.Procesador.cantidad_total_xhect = 0
        self.Procesador.densidadM2 = 0
        self.Procesador.densidadAcre = 0

    def _on_index(self, *largs):
        (super()._on_index)(*largs)
        if self._camera:
            if not self.play:
                self._camera.bind(on_texture=(self.on_tex))

    def on_tex(self, *l):
        cam = self._camera
        if cam.texture is not None:
            if self._reset:
                self.resetVbles()
                self._reset = False
            self.texture_global = cam.texture
            frameRGB = self.frame_from_buf()
            frameRGB = cv2.flip(frameRGB, 0)
            frameRGB_aux = cv2.rotate(frameRGB, cv2.ROTATE_90_CLOCKWISE)
            if self._contar:
                target = self.Procesador.Contar(frameRGB_aux)
                self.countTotal = self.Procesador.countTotal
                self.totalM = self.Procesador.totalM
                self.Procesador.CalculoFinal()
                self.cantidad_total_xhect = self.Procesador.cantidad_total_xhect
                self.densidadM2 = self.Procesador.densidadM2
                self.densidadAcre = self.Procesador.densidadAcre
            else:
                target = self.Procesador.Calibrar(frameRGB_aux, self._distBarras, self._areaBlob)
            frameRGB_aux2 = cv2.rotate(target, cv2.ROTATE_90_COUNTERCLOCKWISE)
            frameRGB = cv2.flip(frameRGB_aux2, 0)
            self.frame_to_screen(frameRGB)
            self.texture = self.texture_global
            self.canvas.ask_update()
        (super(AndroidCamera, self).on_tex)(*l)

    def frame_from_buf(self):
        cam = self._camera
        height, width = cam.texture.height, cam.texture.width
        ImagenBGRA = np.frombuffer(cam.texture.pixels, np.uint8)
        ImagenBGRA = ImagenBGRA.reshape(height, width, 4)
        ImagenRGB = cv2.cvtColor(ImagenBGRA, cv2.COLOR_BGRA2RGB)
        return ImagenRGB

    def frame_to_screen(self, frameRGB):
        ImagenRGBA_modif = cv2.cvtColor(frameRGB, cv2.COLOR_BGR2RGBA)
        finalstage = ImagenRGBA_modif.tobytes()
        self.texture_global.blit_buffer(finalstage, colorfmt="rgba", bufferfmt="ubyte")
