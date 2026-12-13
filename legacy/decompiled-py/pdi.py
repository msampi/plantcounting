# decompyle3 version 3.9.3
# Python bytecode version base 3.8.0 (3413)
# Decompiled from: Python 3.14.7 (main, Aug  5 2026, 10:29:49) [Clang 21.0.0 (clang-2100.1.1.101)]
# Embedded file name: /home/marcelo/Descargas/kivy/programs/.buildozer/android/app/pdi.py
# Compiled at: 2022-10-25 12:07:41
# Size of source mod 2**32: 26392 bytes
from kivy.properties import NumericProperty, ObjectProperty
import cv2, numpy as np

class PDI:

    def __init__(self, _width, _height):
        self.iLowH_amaVerde = 20
        self.iLowH_verde = 40
        self.iHighH = 80
        self.iLowS = 50
        self.iHighS = 255
        self.iLowV = 50
        self.iHighV = 255
        self.color_NARANJA = (80, 160, 240)
        self.color_CYAN = (0, 255, 255)
        self.color_BLUE = (0, 0, 255)
        self.color_RED = (255, 0, 0)
        self.color_WHITE = (255, 255, 255)
        self.anchoScreen = _width
        self.altoScreen = _height
        self.factorMugre = 741
        self.factorRes = 1
        self.areaMin = self.anchoScreen * self.altoScreen / self.factorMugre * self.factorRes
        self.altura = 0.75
        self.ancho = 20
        self.minDist = 100
        self.yPreUp = 50
        self.cantSurcosVisibles = 2
        self.doInitialize = True
        self.countTotal = NumericProperty()
        self.countTotal = 0
        self.totalM = ObjectProperty("float")
        self.totalM = 0.0
        self.cantidad_total_xhect = ObjectProperty("float")
        self.cantidad_total_xhect = 0.0
        self.anchoROImean = 80
        self.anchoMin_ini = 40
        self.anchoMin = 40
        self.distEntreSurcosCM = 53
        self.distEntreSurcosPX = 240.0
        self.xBarritas = 50
        self.escalaPXaM = self.distEntreSurcosCM / self.distEntreSurcosPX / 100
        self.bboxesOld = []
        self.bboxesNew = []

    def non_max_suppression_fast(self, boxes, overlapThresh):
        if len(boxes) == 0:
            return []
        boxes = np.array(boxes)
        if boxes.dtype.kind == "i":
            boxes = boxes.astype("float")
        pick = []
        x1 = boxes[:, 0]
        y1 = boxes[:, 1]
        x2 = boxes[:, 0] + boxes[:, 2]
        y2 = boxes[:, 1] + boxes[:, 3]
        area = (x2 - x1 + 1) * (y2 - y1 + 1)
        idxs = np.argsort(y2)
        while len(idxs) > 0:
            last = len(idxs) - 1
            i = idxs[last]
            pick.append(i)
            xx1 = np.maximum(x1[i], x1[idxs[:last]])
            yy1 = np.maximum(y1[i], y1[idxs[:last]])
            xx2 = np.minimum(x2[i], x2[idxs[:last]])
            yy2 = np.minimum(y2[i], y2[idxs[:last]])
            w = np.maximum(0, xx2 - xx1 + 1)
            h = np.maximum(0, yy2 - yy1 + 1)
            overlap = w * h / area[idxs[:last]]
            idxs = np.delete(idxs, np.concatenate(([last],
             np.where(overlap > overlapThresh)[0])))

        return boxes[pick].astype("int")

    def Contar(self, frame):
        frameHeight = frame.shape[0]
        frameWidth = frame.shape[1]
        yLine = int(frameHeight * self.altura)
        imgHSV = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        frameThr = cv2.inRange(imgHSV, (self.iLowH_verde, self.iLowS, self.iLowV), (self.iHighH, self.iHighS, self.iHighV))
        kernel = np.ones((3, 3), "uint8")
        frameBin = cv2.morphologyEx(frameThr, (cv2.MORPH_ERODE), kernel, iterations=1)
        frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=3)
        cnts = cv2.findContours(frameBin, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        cnts = cnts[0] if len(cnts) == 2 else cnts[1]
        for c in cnts:
            (x, y, w, h) = cv2.boundingRect(c)
            if w < self.anchoMin:
                cv2.drawContours(frameBin, [c], -1, (0, 0, 0), -1)
            frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=3)
            (ret, frameUmb) = cv2.threshold(frameBin, 127, 255, 0)
            frameUmb = cv2.morphologyEx(frameUmb, (cv2.MORPH_ERODE), kernel, iterations=3)
            (contours, hierarchy) = cv2.findContours(frameUmb, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)[-2:]
            factorPersp = 1 - 0.3 * self.distEntreSurcosPX / frameWidth

        if len(contours) > 0:
            if self.doInitialize:
                self.bboxesOld = []
                for (i, c) in enumerate(contours):
                    boundRect = cv2.boundingRect(contours[i])
                    self.bboxesOld.append([boundRect[0], boundRect[1], boundRect[2], boundRect[3]])

                self.doInitialize = False
                self.bboxesOld = self.non_max_suppression_fast(np.array(self.bboxesOld), 0.9)
                distNextBlob = 2 * frameHeight
                for boxOld in self.bboxesOld:
                    centroidDist = [
                     int(boxOld[0] + boxOld[2] / 2), int(boxOld[1] + boxOld[3] / 2)]
                    distBlob = yLine - centroidDist[1]
                    if distBlob < distNextBlob:
                        if distBlob > 0:
                            distNextBlob = distBlob

                if distNextBlob < 2 * frameHeight:
                    cv2.line(frame, (0, yLine - distNextBlob), (frame.shape[1], yLine - distNextBlob), (255,
                                                                                                        0,
                                                                                                        255), 3)
                    self.totalM += distNextBlob * self.escalaPXaM / factorPersp
            else:
                self.bboxesNew = []
                for (i, c) in enumerate(contours):
                    boundRect = cv2.boundingRect(contours[i])
                    self.bboxesNew.append([boundRect[0], boundRect[1], boundRect[2], boundRect[3]])

                self.bboxesNew = self.non_max_suppression_fast(self.bboxesNew, 0.9)
                if len(self.bboxesNew) > 0:
                    for box in self.bboxesNew:
                        (x, y, w, h) = [int(v) for v in box]
                        centroidNew = [int(x + w / 2), int(y + h / 2)]
                        if centroidNew[1] >= yLine:
                            if len(self.bboxesOld) > 0:
                                BBcounted = False
                                for boxOld in self.bboxesOld:
                                    centroidOld = [
                                     int(boxOld[0] + boxOld[2] / 2), int(boxOld[1] + boxOld[3] / 2)]
                                    dist = np.linalg.norm(np.array(centroidNew) - np.array(centroidOld))
                                    if dist < self.minDist:
                                        if (centroidNew[1] >= yLine) & (centroidOld[1] < yLine):
                                            BBcounted = True
                                            self.cantPlantas = int(h / (3.5 * self.anchoMin)) + 1
                                            self.countTotal += self.cantPlantas
                                        else:
                                            break

                                if BBcounted:
                                    distNextBlob = 2 * frameHeight
                                    for boxNewDist in self.bboxesNew:
                                        centroidNewDist = [
                                         int(boxNewDist[0] + boxNewDist[2] / 2), int(boxNewDist[1] + boxNewDist[3] / 2)]
                                        distBlob = yLine - centroidNewDist[1]
                                        if distBlob < distNextBlob:
                                            if distBlob > 0:
                                                distNextBlob = distBlob

                                    if distNextBlob < 2 * frameHeight:
                                        self.totalM += distNextBlob * self.escalaPXaM / factorPersp
                                    cv2.rectangle(frame, (x, y), (x + w, y + h), (0,
                                                                                  0,
                                                                                  255), 2)
                                cv2.rectangle(frame, (x, y), (x + w, y + h), (0, 255,
                                                                              255), 2)
                            self.bboxesOld = self.bboxesNew.copy()

            overlay = frame.copy()
            cv2.line(overlay, (int(frameWidth / 2) - int(self.distEntreSurcosPX / 2), yLine - 30), (int(frameWidth / 2) - int(self.distEntreSurcosPX / 2), yLine + 30), (0,
                                                                                                                                                                         0,
                                                                                                                                                                         255), 20, cv2.LINE_AA)
            cv2.line(overlay, (int(frameWidth / 2) + int(self.distEntreSurcosPX / 2), yLine - 30), (int(frameWidth / 2) + int(self.distEntreSurcosPX / 2), yLine + 30), (0,
                                                                                                                                                                         0,
                                                                                                                                                                         255), 20, cv2.LINE_AA)
            cv2.line(overlay, (0, yLine), (frameWidth - 1, yLine), self.color_RED, 3)
            cv2.rectangle(overlay, (int(frameWidth / 2) - 50, frameHeight - 85), (int(frameWidth / 2) + 50, frameHeight - 25), self.color_CYAN, -1)
            alpha = 0.5
            cv2.addWeighted(frame, alpha, overlay, 1 - alpha, 0, frame)
            cv2.rectangle(frame, (int(frameWidth / 2) - 50, frameHeight - 85), (int(frameWidth / 2) + 50, frameHeight - 25), self.color_CYAN, 2)
            cv2.putText(frame, str(self.countTotal), (int(frameWidth / 2) - 15, frameHeight - 40), cv2.FONT_HERSHEY_SIMPLEX, 1.2, self.color_WHITE, 2)
            return frame

    def contar2(self, frame):
        frameHeight = frame.shape[0]
        frameWidth = frame.shape[1]
        yLine = int(frameHeight * self.altura)
        widthApp = frameWidth
        heightApp = frameHeight
        imgHSV = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        frameThr = cv2.inRange(imgHSV, (self.iLowH_amaVerde, self.iLowS, self.iLowV), (self.iHighH, self.iHighS, self.iHighV))
        kernel = np.ones((3, 3), "uint8")
        frameBin = cv2.morphologyEx(frameThr, (cv2.MORPH_ERODE), kernel, iterations=1)
        frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=3)
        cnts = cv2.findContours(frameBin, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        cnts = cnts[0] if len(cnts) == 2 else cnts[1]
        for c in cnts:
            (x, y, w, h) = cv2.boundingRect(c)
            if w < self.anchoMin:
                cv2.drawContours(frameBin, [c], -1, (0, 0, 0), -1)
            frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=5)
            (ret, frameUmb) = cv2.threshold(frameBin, 127, 255, 0)
            cnts = cv2.findContours(frameUmb, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)[-2:]

        cnts = cnts[0] if len(cnts) == 2 else cnts[1]
        for c in cnts:
            (x, y, w, h) = cv2.boundingRect(c)
            if w < self.anchoROImean:
                if h < self.anchoROImean:
                    cv2.drawContours(frameUmb, [c], -1, (0, 0, 0), -1)
                (ret, frameUmb) = cv2.threshold(frameUmb, 127, 255, 0)
                (contours, hierarchy) = cv2.findContours(frameUmb, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)[-2:]
                factorPersp = 1 - 0.5 * self.distEntreSurcosPX / widthApp

        if len(contours) > 0:
            if self.doInitialize:
                self.bboxesOld = []
                for (i, c) in enumerate(contours):
                    boundRect = cv2.boundingRect(contours[i])
                    self.bboxesOld.append([boundRect[0], boundRect[1], boundRect[2], boundRect[3]])

                self.doInitialize = False
                self.bboxesOld = self.non_max_suppression_fast(np.array(self.bboxesOld), 0.1)
                distNextBlob = 2 * heightApp
                for boxOld in self.bboxesOld:
                    centroidDist = [
                     int(boxOld[0] + boxOld[2] / 2), int(boxOld[1] + boxOld[3] / 2)]
                    distBlob = yLine - centroidDist[1]
                    if distBlob < distNextBlob:
                        if distBlob > 0:
                            distNextBlob = distBlob

                if distNextBlob < 2 * heightApp:
                    self.totalM += distNextBlob * self.escalaPXaM / factorPersp
            else:
                self.bboxesNew = []
                for (i, c) in enumerate(contours):
                    boundRect = cv2.boundingRect(contours[i])
                    self.bboxesNew.append([boundRect[0], boundRect[1], boundRect[2], boundRect[3]])

                self.bboxesNew = self.non_max_suppression_fast(self.bboxesNew, 0.1)
                if len(self.bboxesNew) > 0:
                    for box in self.bboxesNew:
                        (x, y, w, h) = [int(v) for v in box]
                        centroidNew = [int(x + w / 2), int(y + h / 2)]
                        if centroidNew[1] >= yLine:
                            if len(self.bboxesOld) > 0:
                                BBcounted = False
                                for boxOld in self.bboxesOld:
                                    centroidOld = [
                                     int(boxOld[0] + boxOld[2] / 2), int(boxOld[1] + boxOld[3] / 2)]
                                    dist = np.linalg.norm(np.array(centroidNew) - np.array(centroidOld))
                                    if dist < self.minDist:
                                        if (centroidNew[1] >= yLine) & (centroidOld[1] < yLine):
                                            BBcounted = True
                                        else:
                                            break

                                if BBcounted:
                                    self.countTotal += 1
                                    distNextBlob = 2 * heightApp
                                    for boxNewDist in self.bboxesNew:
                                        centroidNewDist = [
                                         int(boxNewDist[0] + boxNewDist[2] / 2), int(boxNewDist[1] + boxNewDist[3] / 2)]
                                        distBlob = yLine - centroidNewDist[1]
                                        if distBlob < distNextBlob:
                                            if distBlob > 0:
                                                distNextBlob = distBlob

                                    if distNextBlob < 2 * heightApp:
                                        self.totalM += distNextBlob * self.escalaPXaM / factorPersp
                                    cv2.rectangle(frame, (x, y), (x + w, y + h), (0,
                                                                                  0,
                                                                                  255), 2)
                                cv2.rectangle(frame, (x, y), (x + w, y + h), (0, 255,
                                                                              255), 2)
                            self.bboxesOld = self.bboxesNew.copy()

            overlay = frame.copy()
            cv2.line(overlay, (int(frameWidth / 2) - int(self.distEntreSurcosPX / 2), yLine - 30), (int(frameWidth / 2) - int(self.distEntreSurcosPX / 2), yLine + 30), (0,
                                                                                                                                                                         0,
                                                                                                                                                                         255), 20, cv2.LINE_AA)
            cv2.line(overlay, (int(frameWidth / 2) + int(self.distEntreSurcosPX / 2), yLine - 30), (int(frameWidth / 2) + int(self.distEntreSurcosPX / 2), yLine + 30), (0,
                                                                                                                                                                         0,
                                                                                                                                                                         255), 20, cv2.LINE_AA)
            cv2.line(overlay, (0, yLine), (frameWidth - 1, yLine), self.color_RED, 3)
            cv2.rectangle(overlay, (int(frameWidth / 2) - 50, frameHeight - 110), (int(frameWidth / 2) + 50, frameHeight - 10), self.color_CYAN, -1)
            alpha = 0.5
            cv2.addWeighted(frame, alpha, overlay, 1 - alpha, 0, frame)
            cv2.rectangle(frame, (int(frameWidth / 2) - 50, frameHeight - 110), (int(frameWidth / 2) + 50, frameHeight - 10), self.color_CYAN, 2)
            cv2.putText(frame, str(self.countTotal), (int(frameWidth / 2) - 20, frameHeight - 40), cv2.FONT_HERSHEY_SIMPLEX, 1.2, self.color_WHITE, 2)
            return frame

    def CalculoFinal(self):
        if not self.totalM == 0:
            self.cantidad_total_xhect = 10000 * (self.countTotal / (self.totalM * self.cantSurcosVisibles)) / (self.distEntreSurcosCM / 100)
            self.densidadM2 = self.cantidad_total_xhect / 10000
            self.densidadAcre = self.cantidad_total_xhect / 2.47105
        else:
            self.cantidad_total_xhect = 0
            self.densidadM2 = 0
            self.densidadAcre = 0

    def Calibrar(self, _frame, _distBarras, _areaBlob):
        frame = _frame.copy()
        imgHSV = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        frameThr = cv2.inRange(imgHSV, (self.iLowH_amaVerde, self.iLowS, self.iLowV), (self.iHighH, self.iHighS, self.iHighV))
        kernel = np.ones((3, 3), "uint8")
        frameBin = cv2.morphologyEx(frameThr, (cv2.MORPH_ERODE), kernel, iterations=1)
        frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=2)
        cnts = cv2.findContours(frameBin, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        cnts = cnts[0] if len(cnts) == 2 else cnts[1]
        for c in cnts:
            (x, y, w, h) = cv2.boundingRect(c)
            if not w < self.anchoMin:
                if w > 4 * self.anchoMin:
                    pass
            cv2.drawContours(frameBin, [c], -1, (0, 0, 0), -1)

        frameBin = cv2.morphologyEx(frameBin, (cv2.MORPH_DILATE), kernel, iterations=2)
        (ret, frameUmb) = cv2.threshold(frameBin, 127, 255, 0)
        (contours, hierarchy) = cv2.findContours(frameUmb, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)[-2:]
        cv2.drawContours(frame, contours, -1, (80, 160, 240), 2)
        xCentro = int(frame.shape[1] / 2.0)
        yCentro = int(frame.shape[0] / 2.0)
        xBarritas = int(xCentro * _distBarras)
        self.anchoROImean = int(self.anchoMin_ini * (_areaBlob + 0.5))
        self.anchoMin = int(self.anchoMin_ini * (_areaBlob + 0.5) / 2)
        overlay = frame.copy()
        cv2.line(overlay, (xCentro - xBarritas, int(yCentro - 0.25 * yCentro)), (xCentro - xBarritas, int(yCentro + 0.25 * yCentro)), (0,
                                                                                                                                       0,
                                                                                                                                       255), 10, cv2.LINE_AA)
        cv2.line(overlay, (xCentro + xBarritas, int(yCentro - 0.25 * yCentro)), (xCentro + xBarritas, int(yCentro + 0.25 * yCentro)), (0,
                                                                                                                                       0,
                                                                                                                                       255), 10, cv2.LINE_AA)
        cv2.rectangle(overlay, (xCentro - xBarritas - self.anchoMin, yCentro - self.anchoMin), (xCentro - xBarritas + self.anchoMin, yCentro + self.anchoMin), (255,
                                                                                                                                                                0,
                                                                                                                                                                0), 5)
        cv2.rectangle(overlay, (xCentro + xBarritas - self.anchoMin, yCentro - self.anchoMin), (xCentro + xBarritas + self.anchoMin, yCentro + self.anchoMin), (255,
                                                                                                                                                                0,
                                                                                                                                                                0), 5)
        alpha = 0.5
        cv2.addWeighted(frame, alpha, overlay, 1 - alpha, 0, frame)
        self.distEntreSurcosPX = 2 * xBarritas
        if xBarritas == 0:
            self.escalaPXaM = self.distEntreSurcosCM / 1 / 100
        else:
            self.escalaPXaM = self.distEntreSurcosCM / self.distEntreSurcosPX / 100
        return frame
