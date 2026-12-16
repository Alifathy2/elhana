/* QR generator (qrcode-generator 1.4.4, MIT, (c) Kazuhiko Arase) - inlined so OTA updates carry it */
(function(){
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

;window.EH_QR={QRCode:function(tn,ecl){return qrcode(tn,ecl);},ECL:{L:'L',M:'M',Q:'Q',H:'H'}};
})();
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var K = { acc: 'elhana.accounts', cur: 'elhana.cur', snd: 'elhana.sound', cats: 'elhana.cats', pos: 'aliiptv.pos', seen: 'elhana.seen',
    lang: 'elhana.lang', h24: 'elhana.h24', sbc: 'elhana.sbc', sbshow: 'elhana.sbshow', fav: 'elhana.fav', toff: 'elhana.toff', sbsize: 'elhana.sbsize', theme: 'elhana.theme', bg: 'elhana.bg', terms: 'elhana.terms', prog: 'elhana.prog' };
  var SCREENS = ['login', 'accounts', 'home', 'settings', 'main', 'detail'];
  var cfg = null, info = null, m3u = null, favs = [];
  var state = { type: 'live', catId: null, list: [], shown: 0, mode: 'rows', favCat: 'live' };
  var cache = { cats: {}, streams: {} };
  var PAGE = 48;
  var lastFocus = null, detFrom = null, det = null, loginType = 'xtream', setSec = 'general';
  var timeOffset = +(store(K.toff) || 0);
  function nowMs() { return Date.now() + timeOffset; }
  function nowDate() { return new Date(nowMs()); }
  var play = { live: false, list: null, index: 0, url: '', master: '', title: '', triedTs: false, ep: null };
  var vipLoc = null;

  function store(k, v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function safeUrl(u, allowDataImg) {
    var s = String(u == null ? '' : u).trim();
    if (!s) return '';
    if (allowDataImg && /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) return s;
    if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
    return '';
  }
  function isMixedContent(u) {
    return location.protocol === 'https:' && /^http:\/\//i.test(String(u || '').trim());
  }
  function busy(on) { $('loading').classList.toggle('hidden', !on); }
  function two(n) { return n < 10 ? '0' + n : '' + n; }

  /* ---------- اللغة / Language ---------- */
  var T = {
    ar: {
      name_ph: 'اسم الحساب  (مثال: حساب البيت)', host_ph: 'رابط السيرفر  أو رابط get.php كامل', user_ph: 'اسم المستخدم', pass_ph: 'كلمة المرور', m3u_ph: 'رابط ملف M3U',
      addSignIn: 'إضافة ودخول',
      disc: 'El Hana IPTV مجرد مشغّل وسائط. لا يتضمن التطبيق ولا يوفّر ولا يبيع أي قنوات أو أفلام أو محتوى. لاستخدامه أدخل بيانات اشتراك Xtream Codes أو رابط M3U الخاص بك من مزوّد الخدمة.',
      need: 'اكمل رابط السيرفر واسم المستخدم وكلمة المرور', m3uNeed: 'ادخل رابط ملف M3U', verifying: 'جاري التحقق…', m3uLoading: 'جاري تحميل قائمة M3U…',
      m3uEmpty: 'لم يتم العثور على قنوات في ملف M3U', badauth: 'بيانات الدخول غير صحيحة', inactive: 'الاشتراك غير فعال: ', myacct: 'حسابي',
      badjson: 'رد غير صالح من السيرفر', srvErr: 'خطأ من السيرفر (', connErr: 'تعذر الاتصال بالسيرفر', timeout: 'انتهت مهلة الاتصال',
      back: 'رجوع', accountsT: 'الحسابات', addAcc: 'إضافة حساب جديد', noAccounts: 'لا توجد حسابات محفوظة',
      expires: 'ينتهي الاشتراك: ', live: 'البث المباشر', movies: 'الأفلام', series: 'المسلسلات', favorites: 'المفضلة', settings: 'الإعدادات', switchAcct: 'تغيير الحساب',
      home: 'الرئيسية', search_ph: 'بحث داخل القسم', hideCats: 'إخفاء الأقسام', showCats: 'إظهار الأقسام', noCats: 'لا توجد أقسام', noContent: 'لا يوجد محتوى',
      searchRes: 'نتائج البحث: ', more: 'عرض المزيد', newb: 'جديد', season: 'الموسم', episode: 'الحلقة', episodes: 'حلقات', noEps: 'لا توجد حلقات', loading: 'جاري التحميل…',
      noFav: 'لا يوجد شيء في المفضلة بعد', favAdd: 'إضافة للمفضلة', favRemove: 'إزالة من المفضلة', favHint: 'الزر الأحمر في الريموت = إضافة / إزالة من المفضلة', allLbl: 'الكل', thRed: 'أحمر وأبيض', thWhite: 'أبيض وأحمر', secUi: 'الواجهة',
      play: 'تشغيل', noPlot: 'لا توجد تفاصيل متاحة', nowLbl: 'الآن: ', nextLbl: 'التالي: ', dirLbl: 'المخرج: ', castLbl: 'الممثلون: ', minShort: 'د',
      newOnSrv: 'جديد على السيرفر: ', movie1: 'فيلم', movieN: 'فيلم', series1: 'مسلسل', seriesN: 'مسلسل', and: 'و',
      resume: 'استكمال من ', buffering: 'جاري التحميل…', cantPlay: 'تعذر تشغيل هذا المحتوى', liveLbl: 'بث مباشر',
      qualOnly: 'تغيير الجودة متاح للقنوات المباشرة متعددة الجودة فقط', qualRead: 'جاري قراءة الجودات المتاحة…', qualOne: 'هذه القناة متاحة بجودة واحدة فقط',
      qualAuto: 'تلقائي (الأعلى)', qLow: '— الأقل', qHigh: '— الأعلى', qTitle: 'الجودة (من الأقل إلى الأعلى)', qDone: 'تم تغيير الجودة', qFail: 'تعذر قراءة الجودات من السيرفر',
      noAudio: 'لا توجد مسارات صوتية أخرى في هذا البث', track: 'مسار', audioDone: 'تم تغيير المسار الصوتي', audioTitle: 'المسار الصوتي / المعلق',
      btnQuality: 'الجودة', btnAudio: 'الصوت / المعلق', rew: 'رجوع 10 ثوان', fwd: 'تقديم 30 ثانية', stop: 'إيقاف',
      exitQ: 'هل تريد الخروج من التطبيق؟', ok: 'موافق', cancel: 'إلغاء', offline: 'لا يوجد اتصال بالإنترنت', online: 'عاد الاتصال بالإنترنت',
      secGeneral: 'عام', secTime: 'الوقت', secSpeedbar: 'شريط السرعة', secSpeedtest: 'اختبار السرعة',
      language: 'اللغة', sound: 'صوت التنقل', on: 'شغال', off: 'متوقف', clockFmt: 'صيغة الساعة', h12: '12 ساعة', h24: '24 ساعة', am: 'ص', pm: 'م', nowTime: 'الوقت الآن: ',
      sbShow: 'إظهار شريط السرعة', sbColor: 'لون شريط السرعة', cWhite: 'أبيض', cBlack: 'أسود', cYellow: 'أصفر', cCyan: 'سماوي', cGreen: 'أخضر', cRed: 'أحمر',
      stStart: 'ابدأ الاختبار', stRunning: 'جاري الاختبار…', stPing: 'زمن الاستجابة', stDown: 'التحميل', stUp: 'الرفع', stDone: 'تم الاختبار', stFail: 'فشل الاختبار، تحقق من الاتصال',
      stNote: 'الاختبار يتصل بخوادم Cloudflare فقط عند الضغط على "ابدأ الاختبار".', exitAppBtn: 'خروج', catsLbl: 'القائمة الجانبية', phoneAddBtn: 'إضافة من الموبايل (QR)', phoneTitle: 'إضافة حساب من الموبايل', phoneStep1: '١) افتح كاميرا الموبايل وامسح الكود', phoneStep2: '٢) اكتب بيانات Xtream أو رابط M3U في الصفحة واضغط إرسال', phoneWaiting: 'في انتظار الموبايل…', phoneGot: 'تم استلام البيانات، جاري الدخول…', phoneNoCrypto: 'الشاشة دي ما بتدعمش النقل الآمن، اكتب البيانات يدوياً', phoneErr: 'تعذر الاتصال بخدمة الاستقبال، جرّب مرة تانية', phoneSecure: 'البيانات بتتشفر على الموبايل وما بتتفكش غير على الشاشة.', bgWarn: 'تنبيه: تطبيق El Hana IPTV غير مرتبط بموقع postimages.org ولا بأي موقع صور آخر، ولا يتحمل مسؤولية محتواه. استخدم الصور على مسؤوليتك.',  refreshBtn: 'تحديث الواجهة', refreshedMsg: 'تم تحديث الواجهة الرئيسية والبيانات', changeBgBtn: 'تغيير الخلفية', bgChanged: 'تم تغيير خلفية الواجهة الرئيسية', bgReset: 'تمت استعادة الخلفية الافتراضية', bgModalTitle: 'تغيير خلفية الواجهة الرئيسية', bgPhoneTitle: '1. رفع صورة من تليفونك (QR)', bgPhoneDesc: 'امسح الكود بكاميرا تليفونك لرفع الصورة على موقع استضافة مجاني ثم الصق رابط الصورة المباشر هنا، أو اختر صورة من الجهاز مباشرة:', bgDirectTitle: '2. اختيار صورة من الجهاز أو رابط مباشر', bgPickDevice: 'اختيار صورة من الجهاز / الفلاشة', bgUrlPh: 'الصق رابط الصورة المباشر (https://...)', bgApplyUrlBtn: 'تطبيق رابط الصورة', stStop: 'إنهاء الاختبار', stStopped: 'تم إيقاف الاختبار', sbSize: 'حجم خط شريط السرعة', szSmall: 'صغير', szMed: 'متوسط', szLarge: 'كبير', szXL: 'ضخم', sbPkgWarn: '⚠️ تنبيه هام: تفعيل شريط السرعة العلوي أو إجراء اختبارات السرعة المتكررة يستهلك من باقة الإنترنت (وي WE) أثناء التشغيل. إذا كنت على باقة محدودة يُنصح بإيقافه من الأعلى لتوفير الباقة.', timeSync: 'ضبط الوقت تلقائياً', timeReset: 'وقت التلفزيون', timeSyncing: 'جاري مزامنة الوقت…', timeSynced: 'تم ضبط الوقت بنجاح', timeSyncFail: 'تعذر ضبط الوقت', secThemes: 'السمات والمظهر', secSubInfo: 'بيانات الاشتراك', secDevInfo: 'بيانات الجهاز', secContact: 'تواصل بنا', secAbout: 'من نحن', secClearData: 'مسح البيانات', themeChoose: 'اختر سمة بالصور للواجهة:', bgResetBtn: 'استعادة الخلفية الافتراضية', thDefault: 'الافتراضي الملكي', thAhly: 'النادي الأهلي 🔴', thZamalek: 'نادي الزمالك ⚪', thIslamic: 'المسجد النبوي 🕌', thQuran: 'الكعبة المشرفة 🕋', thKids: 'عالم الأطفال 🧸', thAvengers: 'أفينجرز ⚡', thIronman: 'أيرون مان 🦾', thGold: 'الذهبي الفاخر ✨', thMidnight: 'ليلي هادئ 🌙', praiseTop: '⭐ عمل استثنائي بتقييم مرتفع على IMDb! يُعد من أبرز الأعمال الموصى بمشاهدتها لما يتميز به من حبكة مشوقة وإخراج متقن.', praiseGood: '🎬 عمل مميز يحظى بإشادة الجمهور على IMDb، يجمع بين الإثارة وجودة الأداء التمثيلي.', praiseAvg: '🍿 خيار ترفيهي ممتع للمشاهدة العائلية ومتابعي هذا التصنيف.', subUser: 'اسم المستخدم', subStatus: 'حالة الاشتراك', subExp: 'تاريخ الانتهاء', subMaxConn: 'أقصى عدد أجهزة', subActiveConn: 'المتصل حالياً', subServer: 'رابط السيرفر', subType: 'نوع الحساب', devPlatform: 'نظام التشغيل', devRes: 'دقة الشاشة', devLang: 'لغة الجهاز', devNet: 'حالة الاتصال', devAppVer: 'إصدار التطبيق', devStorage: 'حجم البيانات المحفوظة', contactTitle: 'يسعدنا تواصلكم معنا للدعم الفني والاستفسارات:', contactEmailLbl: 'البريد الإلكتروني', contactPhoneLbl: 'رقم الهاتف / واتساب', contactDevLbl: 'المطور', aboutText: 'تطبيق El Hana IPTV هو مشغّل وسائط ذكي متطور مصمم خصيصاً لشاشات LG (webOS) وسامسونج (Tizen) الذكية، يوفّر تجربة مشاهدة سلسة وسريعة للقنوات المباشرة والأفلام والمسلسلات بجودة عالية مع دعم تعدد الحسابات والسمات المخصصة.\n\nتنويه قانوني: التطبيق عبارة عن مشغّل تقني فقط ولا يتضمن أو يبيع أي محتوى مرئي.', clearWarn: 'سيؤدي مسح البيانات إلى حذف جميع الحسابات المحفوظة، المفضلة، سجل المشاهدة، والسمات والعودة إلى نقطة البداية من جديد.', clearBtn: 'مسح جميع البيانات وإعادة التشغيل', clearDone: 'تم مسح البيانات بنجاح… جاري إعادة التشغيل', termsTitle: 'سياسة الخصوصية والشروط والأحكام', termsAccept: 'موافق (Accept)', termsDecline: 'رفض وخروج', termsText: 'مرحباً بك في تطبيق El Hana IPTV.\n\n1. طبيعة التطبيق: هذا التطبيق هو مشغّل وسائط تقني فقط، ولا يوفّر أو يبيع أو يستضيف أي قنوات تلفزيونية أو أفلام أو مسلسلات أو قوائم تشغيل.\n2. مسؤولية المحتوى: المستخدم هو المسؤول الوحيد عن الروابط والبيانات (Xtream Codes أو M3U) التي يقوم بإدخالها، ويجب أن يمتلك حقوق الوصول القانونية لها.\n3. الخصوصية: يتم حفظ بيانات اشتراكك ومفضلتك وسجل مشاهداتك محلياً على جهاز التلفزيون الخاص بك فقط ولا يتم مشاركتها مع أي طرف ثالث.\n\nبالضغط على «موافق»، فإنك تقر بموافقتك الكاملة على هذه الشروط وسياسة الخصوصية.', secUpdate: 'التحديث', updVer: 'الإصدار الحالي', updCheck: 'تحقق من التحديث', updReset: 'العودة للنسخة الأصلية', updChecking: 'جاري البحث عن تحديث…', updLatest: 'أنت على آخر إصدار', updDone: 'تم تنزيل التحديث… جاري إعادة التشغيل', updReady: 'تحديث جديد جاهز، أعد فتح التطبيق', updFail: 'تعذر التحديث، تأكد من الإنترنت', updBadSig: 'تم رفض التحديث: التوقيع غير صالح', updReadyTitle: 'تحديث جديد جاهز 🎉', updReadyBody: 'تم تنزيل الإصدار {v} من التطبيق.\nأعد تشغيل التطبيق الآن لتفعيل التحديث.', updNowBtn: 'إعادة التشغيل الآن', updLaterBtn: 'لاحقًا', updDoneTitle: 'تم تحديث التطبيق ✔', updDoneBody: 'أصبح تطبيقك الآن على الإصدار {v}.\nالجديد في هذا الإصدار:', updResetDone: 'تم الرجوع للنسخة الأصلية… جاري إعادة التشغيل'
    },
    en: {
      name_ph: 'Account name (e.g. Home)', host_ph: 'Server URL or full get.php link', user_ph: 'Username', pass_ph: 'Password', m3u_ph: 'M3U playlist URL',
      addSignIn: 'Add & sign in',
      disc: 'El Hana IPTV is a media player only. It does not include, provide or sell any channels, movies or other content. To use it, enter your own Xtream Codes details or M3U playlist link from your service provider.',
      need: 'Please enter the server URL, username and password', m3uNeed: 'Please enter the M3U playlist URL', verifying: 'Verifying…', m3uLoading: 'Loading M3U playlist…',
      m3uEmpty: 'No entries found in the M3U playlist', badauth: 'Invalid login details', inactive: 'Subscription is not active: ', myacct: 'My account',
      badjson: 'Invalid response from the server', srvErr: 'Server error (', connErr: 'Cannot connect to the server', timeout: 'Connection timed out',
      back: 'Back', accountsT: 'Accounts', addAcc: 'Add new account', noAccounts: 'No saved accounts',
      expires: 'Expires: ', live: 'Live TV', movies: 'Movies', series: 'Series', favorites: 'Favorites', settings: 'Settings', switchAcct: 'Switch account',
      home: 'Home', search_ph: 'Search in this section', hideCats: 'Hide categories', showCats: 'Show categories', noCats: 'No categories', noContent: 'No content',
      searchRes: 'Search results: ', more: 'Show more', newb: 'NEW', season: 'Season', episode: 'Episode', episodes: 'episodes', noEps: 'No episodes', loading: 'Loading…',
      noFav: 'Nothing in favorites yet', favAdd: 'Add to favorites', favRemove: 'Remove from favorites', favHint: 'Red remote button = add / remove favorite', allLbl: 'All', thRed: 'Red and white', thWhite: 'White and red', secUi: 'Interface',
      play: 'Play', noPlot: 'No details available', nowLbl: 'Now: ', nextLbl: 'Next: ', dirLbl: 'Director: ', castLbl: 'Cast: ', minShort: 'min',
      newOnSrv: 'New on your server: ', movie1: 'movie', movieN: 'movies', series1: 'series', seriesN: 'series', and: 'and',
      resume: 'Resuming from ', buffering: 'Loading…', cantPlay: 'Unable to play this content', liveLbl: 'LIVE',
      qualOnly: 'Quality switching is only available for live channels with several qualities', qualRead: 'Reading available qualities…', qualOne: 'This channel has only one quality',
      qualAuto: 'Auto (highest)', qLow: '— Lowest', qHigh: '— Highest', qTitle: 'Quality (lowest to highest)', qDone: 'Quality changed', qFail: 'Could not read qualities from the server',
      noAudio: 'No other audio tracks in this stream', track: 'Track', audioDone: 'Audio track changed', audioTitle: 'Audio track / commentary',
      btnQuality: 'Quality', btnAudio: 'Audio / Commentary', rew: 'Back 10 seconds', fwd: 'Forward 30 seconds', stop: 'Stop',
      exitQ: 'Do you want to exit the app?', ok: 'OK', cancel: 'Cancel', offline: 'No internet connection', online: 'Internet connection restored',
      secGeneral: 'General', secTime: 'Time', secSpeedbar: 'Speed bar', secSpeedtest: 'Speed test',
      language: 'Language', sound: 'Navigation sound', on: 'On', off: 'Off', clockFmt: 'Clock format', h12: '12-hour', h24: '24-hour', am: 'AM', pm: 'PM', nowTime: 'Current time: ',
      sbShow: 'Show speed bar', sbColor: 'Speed bar color', cWhite: 'White', cBlack: 'Black', cYellow: 'Yellow', cCyan: 'Cyan', cGreen: 'Green', cRed: 'Red',
      stStart: 'Start test', stRunning: 'Testing…', stPing: 'Ping', stDown: 'Download', stUp: 'Upload', stDone: 'Test complete', stFail: 'Test failed, check your connection',
      stNote: 'The test connects to Cloudflare servers only when you press "Start test".', exitAppBtn: 'Exit', catsLbl: 'Sidebar', phoneAddBtn: 'Add from phone (QR)', phoneTitle: 'Add an account from your phone', phoneStep1: '1) Scan this code with your phone camera', phoneStep2: '2) Enter your Xtream details or M3U link on the page and press Send', phoneWaiting: 'Waiting for your phone…', phoneGot: 'Details received, signing in…', phoneNoCrypto: 'This TV does not support secure transfer; please type the details', phoneErr: 'Could not reach the relay service, please try again', phoneSecure: 'Details are encrypted on your phone and only decrypted here on the TV.', bgWarn: 'Notice: El Hana IPTV is not affiliated with postimages.org or any other image website and is not responsible for their content. Use images at your own risk.',  refreshBtn: 'Refresh UI', refreshedMsg: 'Home interface & cache refreshed', changeBgBtn: 'Change Background', bgChanged: 'Home background updated', bgReset: 'Default background restored', bgModalTitle: 'Change Home Screen Background', bgPhoneTitle: '1. Upload from Phone (QR)', bgPhoneDesc: 'Scan this QR code with your phone to upload your photo and paste the direct image link, or pick directly from your device:', bgDirectTitle: '2. Device File or Direct Image URL', bgPickDevice: 'Choose Image from Device / USB', bgUrlPh: 'Paste direct image URL (https://...)', bgApplyUrlBtn: 'Apply Image URL', stStop: 'Stop test', stStopped: 'Test stopped', sbSize: 'Speed bar font size', szSmall: 'Small', szMed: 'Medium', szLarge: 'Large', szXL: 'Extra Large', sbPkgWarn: '⚠️ Data Usage Warning: Enabling the top speed bar or running repeated speed tests consumes mobile/home internet quota (WE) while streaming. Turn it off above if you are on a limited data plan.', timeSync: 'Sync time automatically', timeReset: 'Use TV time', timeSyncing: 'Syncing time…', timeSynced: 'Time synced successfully', timeSyncFail: 'Time sync failed', secThemes: 'Themes', secSubInfo: 'Subscription Info', secDevInfo: 'Device Info', secContact: 'Contact Us', secAbout: 'About Us', secClearData: 'Clear Data', themeChoose: 'Choose a visual theme for the interface:', bgResetBtn: 'Reset Default Background', thDefault: 'Royal Default', thAhly: 'Al Ahly SC 🔴', thZamalek: 'Zamalek SC ⚪', thIslamic: 'Prophet Mosque 🕌', thQuran: 'Holy Kaaba 🕋', thKids: 'Kids World 🧸', thAvengers: 'Avengers ⚡', thIronman: 'Iron Man 🦾', thGold: 'Luxury Gold ✨', thMidnight: 'Midnight Calm 🌙', praiseTop: '⭐ Critically acclaimed on IMDb! Highly recommended for its gripping storyline and top-tier production.', praiseGood: '🎬 Popular title praised by viewers on IMDb, featuring strong performances and engaging direction.', praiseAvg: '🍿 Entertaining pick for fans of this genre.', subUser: 'Username', subStatus: 'Status', subExp: 'Expiration Date', subMaxConn: 'Max Connections', subActiveConn: 'Active Connections', subServer: 'Server URL', subType: 'Account Type', devPlatform: 'Platform / OS', devRes: 'Screen Resolution', devLang: 'Device Language', devNet: 'Network Status', devAppVer: 'App Version', devStorage: 'Saved Storage', contactTitle: 'Reach out to us for support and inquiries:', contactEmailLbl: 'Email', contactPhoneLbl: 'Phone / WhatsApp', contactDevLbl: 'Developer', aboutText: 'El Hana IPTV is an advanced smart media player crafted for LG webOS and Samsung Tizen Smart TVs, offering ultra-smooth playback for Live TV, Movies, and Series with multi-account support and rich custom themes.\n\nDisclaimer: This app is strictly a media player and does not provide or sell any media content.', clearWarn: 'Clearing data will erase all saved accounts, favorites, watch progress, and custom themes, resetting the app to a fresh start.', clearBtn: 'Clear All Data & Restart', clearDone: 'All data cleared… restarting', termsTitle: 'Privacy Policy & Terms of Service', termsAccept: 'Accept', termsDecline: 'Decline & Exit', termsText: 'Welcome to El Hana IPTV.\n\n1. Media Player Only: This application is strictly a technical media player. It does not include, sell, host, or provide any TV channels, movies, series, or playlists.\n2. User Responsibility: You are solely responsible for the Xtream Codes credentials or M3U playlist links you enter and must ensure you have legal rights to access such streams.\n3. Privacy: Your account credentials, favorites, and watch progress are stored locally on your TV device only and are never shared with third parties.\n\nBy clicking "Accept", you agree to these Terms of Service and Privacy Policy.', secUpdate: 'Updates', updVer: 'Current version', updCheck: 'Check for updates', updReset: 'Revert to original', updChecking: 'Checking for updates…', updLatest: 'You are on the latest version', updDone: 'Update downloaded… restarting', updReady: 'Update ready, reopen the app', updFail: 'Update failed, check internet connection', updBadSig: 'Update rejected: invalid signature', updReadyTitle: 'A new update is ready 🎉', updReadyBody: 'Version {v} has been downloaded.\nRestart the app now to apply it.', updNowBtn: 'Restart now', updLaterBtn: 'Later', updDoneTitle: 'App updated ✔', updDoneBody: 'Your app is now on version {v}.\nWhat is new:', updResetDone: 'Reverted to original… restarting'
    }
  };
  var LANG = store(K.lang) || (/^ar/i.test(navigator.language || '') ? 'ar' : 'en');
  function tr(k) { return (T[LANG] && T[LANG][k]) || T.en[k] || k; }
  function applyLang() {
    var d = document.documentElement; d.lang = LANG; d.dir = LANG === 'ar' ? 'rtl' : 'ltr';
    var n = document.querySelectorAll('[data-i18n]'), i;
    for (i = 0; i < n.length; i++) n[i].textContent = tr(n[i].getAttribute('data-i18n'));
    n = document.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < n.length; i++) n[i].placeholder = tr(n[i].getAttribute('data-i18n-ph'));
    n = document.querySelectorAll('[data-i18n-title]');
    for (i = 0; i < n.length; i++) n[i].title = tr(n[i].getAttribute('data-i18n-title'));
    n = document.querySelectorAll('.langbtn');
    for (i = 0; i < n.length; i++) n[i].textContent = LANG === 'ar' ? 'English' : 'العربية';
    toggleCats($('main').classList.contains('nocats'));
    var s = curScreen();
    if (s === 'accounts') renderAccounts();
    if (s === 'settings') { renderSettings(setSec); }
    if (s === 'detail') updDetButtons();
    if (s === 'home') showHomeInfo();
  }

  /* ---------- شبكة ---------- */
  function xhr(url, timeout, asText, _retried) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = timeout || 45000;
      try { x.setRequestHeader('Accept', asText ? 'text/plain,*/*' : 'application/json,text/plain,*/*'); } catch (e) {}
      x.onload = function () {
        if (x.status >= 200 && x.status < 300) {
          if (asText) { resolve({ text: x.responseText, url: x.responseURL || url }); return; }
          try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(new Error(tr('badjson'))); }
        } else if (x.status === 403 && !_retried && window.fetch) {
          fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' })
            .then(function (res) {
              if (!res.ok) throw new Error(tr('srvErr') + res.status + ')');
              return res.text();
            })
            .then(function (txt) {
              if (asText) { resolve({ text: txt, url: url }); return; }
              try { resolve(JSON.parse(txt)); } catch (e) { reject(new Error(tr('badjson'))); }
            })
            .catch(function () { reject(new Error(tr('srvErr') + x.status + ')')); });
        } else reject(new Error(tr('srvErr') + x.status + ')'));
      };
      x.onerror = function () { reject(new Error(tr('connErr'))); };
      x.ontimeout = function () { reject(new Error(tr('timeout'))); };
      x.send();
    });
  }
  function api(action, extra, timeout) {
    return xhr(cfg.host + '/player_api.php?username=' + encodeURIComponent(cfg.user) + '&password=' + encodeURIComponent(cfg.pass) +
      (action ? '&action=' + action : '') + (extra || ''), timeout);
  }

  /* ---------- صوت خفيف عند التنقل ---------- */
  var soundOn = store(K.snd) !== false, ac = null, lastTick = 0;
  function tick() {
    if (!soundOn) return;
    var now = Date.now(); if (now - lastTick < 45) return; lastTick = now;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!ac) ac = new AC();
      var o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime;
      o.type = 'sine'; o.frequency.value = 1500;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 0.06);
    } catch (e) {}
  }

  /* ---------- الشاشات ---------- */
  function showScreen(id) { for (var i = 0; i < SCREENS.length; i++) $(SCREENS[i]).classList.toggle('hidden', SCREENS[i] !== id); }
  function curScreen() { for (var i = 0; i < SCREENS.length; i++) if (!$(SCREENS[i]).classList.contains('hidden')) return SCREENS[i]; return ''; }
  function setMsg(t) { $('loginMsg').textContent = t || ''; $('accMsg').textContent = t || ''; }

  /* ---------- حسابات ---------- */
  function acctKey(c) { return c.type === 'm3u' ? 'm3u|' + c.url : c.host + '|' + c.user; }
  function accounts() { var a = store(K.acc); if (!Array.isArray(a)) return []; for (var i = 0; i < a.length; i++) if (!a[i].type) a[i].type = 'xtream'; return a; }
  function shortUrl(u) { return String(u).replace(/^https?:\/\//, '').replace(/[?#].*$/, ''); }
  function parseServer(raw) {
    raw = (raw || '').trim(); if (!raw) return null;
    if (!/^https?:\/\//i.test(raw)) raw = 'http://' + raw;
    var cleanBase = raw.split(/[?#]/)[0].replace(/\/(player_api\.php|get\.php|xmltv\.php|panel_api\.php)$/i, '').replace(/\/+$/, '');
    var m = cleanBase.match(/^(https?:\/\/[^\/?#]+(?:\/[^\/?#]+)*)/i);
    var out = { host: m ? m[1] : cleanBase };
    var u = raw.match(/[?&]username=([^&#]+)/i), p = raw.match(/[?&]password=([^&#]+)/i);
    if (u) out.user = decodeURIComponent(u[1]);
    if (p) out.pass = decodeURIComponent(p[1]);
    return out;
  }
  function renderAccounts() {
    var a = accounts(), h = '';
    for (var i = 0; i < a.length; i++) {
      var c = a[i];
      h += '<div class="arow"><button class="f accbtn" data-a="' + i + '"><b>' + esc(c.name) + '</b><small>' +
        (c.type === 'm3u' ? 'M3U · ' + esc(shortUrl(c.url)) : 'Xtream · ' + esc(shortUrl(c.host))) + '</small></button>' +
        '<button class="f x" data-del="' + i + '">✕</button></div>';
    }
    $('accList').innerHTML = h || '<div class="empty">' + tr('noAccounts') + '</div>';
  }
  function showAccounts() {
    setMsg(''); renderAccounts(); showScreen('accounts');
    var f = $('accList').querySelector('.f') || $('btnAddAcc'); f.focus();
  }
  function showForm() {
    if ($('btnPhoneAdd')) $('btnPhoneAdd').classList.toggle('hidden', !!window.AndroidApp);
    setMsg('');
    $('inName').value = '';
    $('inHost').value = '';
    $('inUser').value = '';
    $('inPass').value = '';
    $('inUrl').value = '';
    setLoginType('xtream');
    showScreen('login');
    $('inName').focus();
  }
  function setLoginType(t) {
    loginType = t;
    var o = document.querySelectorAll('.typesw .opt'), i;
    for (i = 0; i < o.length; i++) o[i].classList.toggle('on', o[i].getAttribute('data-ltype') === t);
    var xt = document.querySelectorAll('.xt'), m3 = document.querySelectorAll('.m3');
    for (i = 0; i < xt.length; i++) xt[i].classList.toggle('hidden', t !== 'xtream');
    for (i = 0; i < m3.length; i++) m3[i].classList.toggle('hidden', t !== 'm3u');
  }
  function doLogin() {
    var name = $('inName').value.trim();
    if (loginType === 'm3u') {
      var url = $('inUrl').value.trim();
      if (!url) { setMsg(tr('m3uNeed')); return; }
      if (!/^https?:\/\//i.test(url)) url = 'http://' + url;
      attempt({ type: 'm3u', name: name || shortUrl(url), url: url }, true);
      return;
    }
    var s = parseServer($('inHost').value);
    var user = $('inUser').value.trim(), pass = $('inPass').value.trim();
    if (s && s.user && !user) user = s.user;
    if (s && s.pass && !pass) pass = s.pass;
    if (!s || !user || !pass) { setMsg(tr('need')); return; }
    attempt({ type: 'xtream', name: name || shortUrl(s.host), host: s.host, user: user, pass: pass }, true);
  }
  function attempt(c, remember, onFail) {
    var prev = { cfg: cfg, info: info, m3u: m3u }, p;
    if (isMixedContent(c.type === 'm3u' ? c.url : c.host)) {
      toast(LANG === 'ar' ? 'تنبيه: الرابط HTTP قد يحظره المتصفح داخل صفحة HTTPS' : 'Warning: HTTP stream inside HTTPS page may be blocked by browser', 4000);
    }
    setMsg(tr(c.type === 'm3u' ? 'm3uLoading' : 'verifying')); busy(true);
    if (c.type === 'm3u') {
      p = xhr(c.url, 120000, true).then(function (r) {
        var data = buildM3U(r.text);
        if (!data) throw new Error(tr('m3uEmpty'));
        return { m3u: data };
      });
    } else {
      cfg = c;
      p = api('').then(function (r) {
        var ui = r && r.user_info;
        if (!ui || String(ui.auth) !== '1') throw new Error(tr('badauth'));
        if (ui.status && ui.status !== 'Active') throw new Error(tr('inactive') + ui.status);
        return { info: ui };
      });
    }
    p.then(function (res) {
      busy(false);
      cfg = c; m3u = res.m3u || null; info = res.info || null;
      if (remember) {
        var a = accounts(), idx = -1;
        for (var i = 0; i < a.length; i++) if (acctKey(a[i]) === acctKey(c)) idx = i;
        if (idx < 0) { a.push(c); idx = a.length - 1; } else a[idx] = c;
        store(K.acc, a); store(K.cur, idx);
      }
      cache = { cats: {}, streams: {} };
      favs = store(K.fav + '.' + acctKey(c)) || [];
      state.type = 'live'; setMsg('');
      showHome(); setTimeout(checkNew, 4000);
    }).catch(function (e) {
      busy(false);
      cfg = prev.cfg; info = prev.info; m3u = prev.m3u;
      setMsg(e.message); if (onFail) onFail();
    });
  }

  /* ---------- M3U ---------- */
  var SE = /^(.*?)[\s._\-]*[Ss](\d{1,2})[\s._\-]*[Ee](\d{1,3})/;
  function classify(it) {
    var u = it.url.toLowerCase(), g = (it.group || '').toLowerCase();
    if (/\/series\//.test(u)) return 'series';
    if (/\/movie\//.test(u)) return 'movies';
    if (/(^|[^a-z])(series|seasons?|tv shows?)([^a-z]|$)|مسلسل/.test(g)) return 'series';
    if (/movie|film|vod|cinema|فيلم|أفلام|افلام/.test(g)) return 'movies';
    if (/\.(mp4|mkv|avi|mov)(\?|$)/.test(u)) return SE.test(it.name) ? 'series' : 'movies';
    return 'live';
  }
  function buildM3U(text) {
    var lines = text.split(/\r?\n/), items = [], cur = null, i, L, m;
    for (i = 0; i < lines.length; i++) {
      L = lines[i].trim(); if (!L) continue;
      if (L.indexOf('#EXTINF') === 0) {
        cur = { name: '', logo: '', group: '' };
        m = L.match(/tvg-logo="([^"]*)"/i); if (m) cur.logo = m[1];
        m = L.match(/group-title="([^"]*)"/i); if (m) cur.group = m[1];
        var c = L.lastIndexOf(','); cur.name = (c >= 0 ? L.slice(c + 1) : '').trim();
        if (!cur.name) { m = L.match(/tvg-name="([^"]*)"/i); if (m) cur.name = m[1]; }
      } else if (L.charAt(0) === '#') {
        if (L.indexOf('#EXTGRP:') === 0 && cur && !cur.group) cur.group = L.slice(8).trim();
      } else if (cur) { cur.url = L; items.push(cur); cur = null; }
    }
    if (!items.length) return null;
    function mk() { return { cats: [], by: {}, all: [], idx: {} }; }
    var data = { live: mk(), movies: mk(), series: mk(), seriesById: {} }, smap = {};
    function addTo(ty, group, o) {
      var d = data[ty], g = group || 'Other';
      if (d.idx[g] === undefined) { d.idx[g] = d.cats.length; d.cats.push({ category_id: String(d.idx[g]), category_name: g }); d.by[d.idx[g]] = []; }
      d.by[d.idx[g]].push(o); d.all.push(o);
    }
    for (i = 0; i < items.length; i++) {
      var it = items[i], ty = classify(it);
      if (ty === 'series') {
        var mm = it.name.match(SE), sname = mm ? mm[1].replace(/[\s\-_.]+$/, '') || it.name : it.name, sn = mm ? +mm[2] : 1, key = (it.group || '') + '|' + sname;
        var so = smap[key];
        if (!so) {
          so = smap[key] = { name: sname, stream_icon: it.logo, _id: 's:' + key, series_id: 's:' + key, _eps: {}, _n: 0 };
          data.seriesById[so._id] = so; addTo('series', it.group, so);
        }
        so._n++;
        (so._eps[sn] = so._eps[sn] || []).push({ id: it.url, title: it.name, ep: mm ? +mm[3] : so._n, season: sn, url: it.url });
      } else {
        addTo(ty, it.group, { name: it.name, stream_icon: it.logo, _id: it.url, _url: it.url });
      }
    }
    return data;
  }

  /* ---------- السمات بالصور الحقيقية + تغيير الخلفية من التليفون ---------- */
  var THEMES = [
    { id: 'default', name: 'thDefault', bg: '#090e1c', bg1: '#1b2a5e', bg2: '#2a1b5e', card: '#161e38', ac: '#5f8fff', ac2: '#8a6bff', img: '' },
    { id: 'ahly',    name: 'thAhly',    bg: '#140407', bg1: '#8b0016', bg2: '#3d0009', card: '#24090e', ac: '#e50914', ac2: '#b8000c', img: 'https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=1600&q=80' },
    { id: 'zamalek', name: 'thZamalek', bg: '#121318', bg1: '#3a3f4d', bg2: '#7a0c18', card: '#1e212b', ac: '#ffffff', ac2: '#d90429', img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Zamalek_SC_Banner,_Egyptian_Premier_League,_Borg_El_Arab_Stadium_01.jpg?width=1600' },
    { id: 'islamic', name: 'thIslamic', bg: '#071410', bg1: '#0f4c3a', bg2: '#4a3508', card: '#0e241d', ac: '#d4af37', ac2: '#1b7a5e', img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Al-Masjid_an_Nabawi.jpg?width=1600' },
    { id: 'quran',   name: 'thQuran',   bg: '#04120b', bg1: '#0b5332', bg2: '#072b1b', card: '#0a2116', ac: '#10b981', ac2: '#059669', img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Masjid-Al-Nabawi_Madinah.jpg?width=1600' },
    { id: 'kids',    name: 'thKids',    bg: '#100c29', bg1: '#ff6b6b', bg2: '#4ecdc4', card: '#1d1745', ac: '#ff9f1c', ac2: '#2ec4b6', img: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1600&q=80' },
    { id: 'avengers',name: 'thAvengers',bg: '#0b0c1d', bg1: '#311b92', bg2: '#004d40', card: '#151733', ac: '#7c4dff', ac2: '#00bfa5', img: 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1600&q=80' },
    { id: 'ironman', name: 'thIronman', bg: '#170606', bg1: '#991b1b', bg2: '#92400e', card: '#290d0d', ac: '#f59e0b', ac2: '#dc2626', img: 'https://images.unsplash.com/photo-1612036782180-6f0b6cd846fe?auto=format&fit=crop&w=1600&q=80' },
    { id: 'gold',    name: 'thGold',    bg: '#110e08', bg1: '#4d3b14', bg2: '#1f190c', card: '#1f1a10', ac: '#eab308', ac2: '#ca8a04', img: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1600&q=80' },
    { id: 'midnight',name: 'thMidnight',bg: '#05070d', bg1: '#111827', bg2: '#090d16', card: '#0f172a', ac: '#38bdf8', ac2: '#0284c7', img: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=1600&q=80' }
  ];
  function currentThemeObj() {
    var tid = store(K.theme) || 'default';
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === tid) return THEMES[i];
    return THEMES[0];
  }
  THEMES.push({ id: 'redwhite', name: 'thRed', bg: '#3a0208', bg1: '#8e0712', bg2: '#2a0106', card: 'rgba(255,255,255,.08)', ac: '#e30613', ac2: '#ffffff', img: '' },
    { id: 'whitered', name: 'thWhite', bg: '#2b2f3a', bg1: '#dfe3ea', bg2: '#8a0f1c', card: 'rgba(255,255,255,.1)', ac: '#d0021b', ac2: '#ffffff', img: '' });
  /* Samsung: if the page shows up without its stylesheet, put it back */
  function cssOk() { var h = document.querySelector('.hidden'); return !h || window.getComputedStyle(h).display === 'none'; }
  function healCss() {
    if (cssOk()) return;
    try {
      var o = JSON.parse(localStorage.getItem('elhana.ota'));
      if (o && o.css) { var st = document.createElement('style'); st.textContent = o.css; document.head.appendChild(st); }
    } catch (e) {}
    if (!cssOk()) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'style.css'; document.head.appendChild(l); }
  }
  healCss(); [1000, 3000, 8000].forEach(function (ms) { setTimeout(healCss, ms); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) healCss(); });
  function applyTheme(id) {
    if (id) store(K.theme, id);
    var th = currentThemeObj();
    var r = document.documentElement.style;
    r.setProperty('--bg', th.bg); r.setProperty('--bg1', th.bg1); r.setProperty('--bg2', th.bg2);
    r.setProperty('--card', th.card); r.setProperty('--ac', th.ac); r.setProperty('--ac2', th.ac2);
    applyCustomBg();
    applyFit();
  }
  function applyCustomBg() {
    var customBg = null;
    try { customBg = localStorage.getItem(K.bg); } catch (e) {}
    var th = currentThemeObj();
    var finalImg = safeUrl(customBg || th.img || '', true);
    if (finalImg) {
      document.body.style.backgroundImage = 'linear-gradient(rgba(6,10,22,0.55), rgba(6,10,22,0.68)), url("' + encodeURI(finalImg).replace(/"/g, '%22') + '")';
    } else {
      document.body.style.backgroundImage = '';
    }
  }
  function bgModalOpen() { return !$('bgdlg').classList.contains('hidden'); }
  function openBgModal() {
    var uploadHost = 'https://postimages.org/';
    var qrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(uploadHost);
    $('bgQrWrap').innerHTML = '<img src="' + qrSrc + '" alt="QR"><div class="bg-qr-url">postimages.org</div>';
    $('inBgUrl').value = '';
    // A TV has no file picker (an <input type=file> opens nothing), so this button is only shown inside the Android app
    $('btnBgLocalFile').classList.toggle('hidden', !window.AndroidApp);
    $('bgdlg').classList.remove('hidden');
    (window.AndroidApp ? $('btnBgLocalFile') : $('inBgUrl')).focus();
  }
  function closeBgModal() {
    $('bgdlg').classList.add('hidden');
    if (curScreen() === 'home' && $('btnHomeBg')) $('btnHomeBg').focus();
    else if (curScreen() === 'settings') renderSettings('themes');
  }
  /* Fit any picture to the screen: scale to cover the screen size and crop the centre */
  function screenSize() {
    var w = Math.max(window.screen.width || 0, window.innerWidth || 0) || 1920, h = Math.max(window.screen.height || 0, window.innerHeight || 0) || 1080;
    if (w < h) { var t = w; w = h; h = t; }
    var k = Math.min(1, 1920 / w);
    return { w: Math.round(w * k), h: Math.round(h * k) };
  }
  function fitBgToScreen(src, done) {
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        var s = screenSize(), cv = document.createElement('canvas');
        cv.width = s.w; cv.height = s.h;
        var r = Math.max(s.w / img.width, s.h / img.height), dw = img.width * r, dh = img.height * r;
        cv.getContext('2d').drawImage(img, (s.w - dw) / 2, (s.h - dh) / 2, dw, dh);
        done(cv.toDataURL('image/jpeg', 0.8));
      } catch (err) { done(null); }
    };
    img.onerror = function () { done(null); };
    img.src = src;
  }
  function saveBg(value) {
    try { localStorage.setItem(K.bg, value); } catch (e) { toast(tr('bgTooBig') || 'Image too large', 3000); return; }
    applyCustomBg(); closeBgModal(); toast(tr('bgChanged'), 3000);
  }
  var _bgInpBound = false;
  function pickHomeBg() {
    var inp = $('bgFileInput');
    if (!inp) return;
    if (!_bgInpBound) {
      _bgInpBound = true;
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) { fitBgToScreen(ev.target.result, function (d) { if (d) saveBg(d); }); };
        reader.readAsDataURL(file);
      });
    }
    inp.value = '';
    inp.click();
  }
  function applyBgUrl() {
    var u = $('inBgUrl').value.trim();
    if (!u) return;
    // try to resample to the screen size; if the site blocks it (no CORS) keep the link and let CSS "cover" fit it
    fitBgToScreen(u, function (d) { saveBg(d || u); });
  }
  function resetHomeBg() {
    try { localStorage.removeItem(K.bg); } catch (e) {}
    applyCustomBg();
    closeBgModal();
    toast(tr('bgReset'), 3000);
  }

  /* ---------- الطقس والموقع (GPS + IP تلقائي) ---------- */
  var weatherData = { temp: null, city: '', code: null, fetched: 0 };
  function weatherIcon(c) {
    if (c == null) return '⛅';
    if (c === 0) return '☀️';
    if (c <= 3) return '⛅';
    if (c <= 48) return '🌫️';
    if (c <= 67) return '🌧️';
    if (c <= 77) return '❄️';
    return '⛈️';
  }
  function fetchWeatherByCoords(lat, lon, cityLabel) {
    vipLoc = [lat, lon];
    xhr('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current_weather=true', 10000).then(function (w) {
      if (w && w.current_weather) {
        weatherData.temp = Math.round(w.current_weather.temperature);
        weatherData.code = w.current_weather.weathercode;
        if (cityLabel) weatherData.city = cityLabel;
        weatherData.fetched = Date.now();
        updHomeWidget();
      }
    }).catch(function () {});
  }
  function initWeather() {
    if (navigator.geolocation) {
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          fetchWeatherByCoords(pos.coords.latitude.toFixed(3), pos.coords.longitude.toFixed(3), weatherData.city || (LANG === 'ar' ? 'موقعك الحالي' : 'Local'));
        }, function () { fetchWeatherByIp(); }, { timeout: 5000 });
        return;
      } catch (e) {}
    }
    fetchWeatherByIp();
  }
  function fetchWeatherByIp() {
    xhr('https://ipapi.co/json/', 10000).then(function (loc) {
      if (loc && loc.latitude && loc.longitude) {
        fetchWeatherByCoords(loc.latitude, loc.longitude, loc.city || loc.country_name || '');
      }
    }).catch(function () {
      fetchWeatherByCoords(31.036, 30.468, LANG === 'ar' ? 'مصر' : 'Egypt');
    });
  }
  function updHomeWidget() {
    var d = nowDate();
    if ($('hwTime')) $('hwTime').textContent = fmtClockDate(d);
    if ($('hwDate')) $('hwDate').textContent = d.getFullYear() + '/' + two(d.getMonth() + 1) + '/' + two(d.getDate());
    if ($('hwLoc')) $('hwLoc').textContent = weatherData.city || (LANG === 'ar' ? 'الطقس المحلي' : 'Local Weather');
    if ($('hwWeather')) $('hwWeather').textContent = weatherData.temp != null ? (weatherIcon(weatherData.code) + ' ' + weatherData.temp + '°C') : '⛅ --°C';
  }

  /* ---------- الرئيسية ---------- */
  function showHomeInfo() {
    $('acctName').textContent = cfg ? cfg.name : '';
    if (info && info.exp_date && +info.exp_date > 0) {
      var d = new Date(+info.exp_date * 1000);
      $('expiry').textContent = tr('expires') + d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
    } else $('expiry').textContent = cfg && cfg.type === 'm3u' ? 'M3U' : '';
    updHomeWidget();
  }
  function showHome() {
    busy(false); vipBack = false; showScreen('home'); showHomeInfo(); vipRender();
    var tiles = document.querySelectorAll('.tile'), want = tiles[0];
    for (var i = 0; i < tiles.length; i++) if (tiles[i].getAttribute('data-type') === state.type) want = tiles[i];
    want.focus();
    setTimeout(prefetch, 300);
  }
  function refreshHome() {
    cache = { cats: {}, streams: {} };
    if (cfg) attempt(cfg, false);
    else showHomeInfo();
    initWeather();
    toast(tr('refreshedMsg'), 2500);
  }
  function enterSection(t) { showScreen('main'); setType(t, true); }

  /* ---------- مفضلة ---------- */
  function itType() { return state.type === 'fav' ? state.favCat : state.type; }
  function itId(ty, s) { return s._id !== undefined ? s._id : (ty === 'series' ? s.series_id : s.stream_id); }
  function itIcon(s) { return s.stream_icon || s.cover || ''; }
  function favKey() { return K.fav + '.' + acctKey(cfg); }
  function isFav(ty, id) { for (var i = 0; i < favs.length; i++) if (favs[i].t === ty && favs[i].id === String(id)) return true; return false; }
  function toggleFav(ty, s) {
    var id = String(itId(ty, s)), i;
    for (i = 0; i < favs.length; i++) if (favs[i].t === ty && favs[i].id === id) { favs.splice(i, 1); store(favKey(), favs); return false; }
    favs.push({ t: ty, id: id, name: s.name, icon: itIcon(s), ext: s.container_extension || '', rating: s.rating || '', url: s._url || '' });
    store(favKey(), favs); return true;
  }
  function favToItem(f) {
    var o;
    if (cfg.type === 'm3u') {
      o = { name: f.name, stream_icon: f.icon, _id: f.id, _url: f.url, rating: f.rating };
      if (f.t === 'series' && m3u && m3u.seriesById[f.id]) { o._eps = m3u.seriesById[f.id]._eps; o.series_id = f.id; }
      return o;
    }
    o = { name: f.name, stream_icon: f.icon, rating: f.rating, container_extension: f.ext };
    if (f.t === 'series') o.series_id = f.id; else o.stream_id = f.id;
    return o;
  }
  function favItems(ty) { var out = []; for (var i = 0; i < favs.length; i++) if (favs[i].t === ty) out.push(favToItem(favs[i])); return out; }
  function updHearts() {
    var els = $('grid').querySelectorAll('.item[data-i]'), ty = itType();
    for (var i = 0; i < els.length; i++) {
      var s = state.list[+els[i].getAttribute('data-i')], h = els[i].querySelector('.heart');
      if (s && h) h.classList.toggle('on', isFav(ty, itId(ty, s)));
    }
  }

  /* ---------- التصفح ---------- */
  var ACT = {
    live: { cats: 'get_live_categories', list: 'get_live_streams' },
    movies: { cats: 'get_vod_categories', list: 'get_vod_streams' },
    series: { cats: 'get_series_categories', list: 'get_series' }
  };
  function setType(t, focus) {
    state.type = t; state.catId = null;
    $('search').value = '';
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-type') === t);
    $('grid').innerHTML = ''; $('crumb').textContent = ''; $('cats').innerHTML = '';
    $('favhint').style.visibility = 'visible';
    if (t === 'fav') {
      var types = ['live', 'movies', 'series'], h = '', first = null;
      for (i = 0; i < types.length; i++) {
        var n = 0; for (var j = 0; j < favs.length; j++) if (favs[j].t === types[i]) n++;
        if (n && !first) first = types[i];
        h += '<button class="f cat" data-id="' + types[i] + '">' + esc(tr(types[i])) + ' (' + n + ')</button>';
      }
      $('cats').innerHTML = h;
      openCat(first || 'live', focus);
      return;
    }
    loadCats(t).then(function (cats) {
      if (state.type !== t) return;
      var h2 = '<button class="f cat" data-id="">' + esc(tr('allLbl')) + '</button>';
      for (var k = 0; k < cats.length; k++)
        h2 += '<button class="f cat" data-id="' + esc(cats[k].category_id) + '">' + esc(cats[k].category_name) + '</button>';
      $('cats').innerHTML = h2;
      if (cats.length) {
        var want = vipCat && cats.filter(function (c) { return vipCat.test(c.category_name); })[0]; vipCat = null;
        openCat(String((want || cats[0]).category_id), focus);
      }
    }).catch(function (e) { busy(false); $('cats').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function loadCats(t) {
    if (m3u) return Promise.resolve(m3u[t].cats);
    if (cache.cats[t]) return Promise.resolve(cache.cats[t]);
    busy(true);
    return api(ACT[t].cats).then(function (r) { busy(false); cache.cats[t] = Array.isArray(r) ? r : []; return cache.cats[t]; });
  }
  function loadStreams(t, catId) {
    if (m3u) return Promise.resolve(catId ? (m3u[t].by[catId] || []) : m3u[t].all);
    var k = t + ':' + (catId || 'all');
    if (cache.streams[k]) return Promise.resolve(cache.streams[k]);
    busy(true);
    return api(ACT[t].list, catId ? '&category_id=' + encodeURIComponent(catId) : '').then(function (r) {
      busy(false); cache.streams[k] = Array.isArray(r) ? r : []; return cache.streams[k];
    });
  }
  function openCat(id, focus) {
    var t = state.type; state.catId = id;
    var btns = document.querySelectorAll('.cat'), name = '';
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-id') === id;
      btns[i].classList.toggle('on', on); if (on) name = btns[i].textContent;
    }
    $('crumb').textContent = name;
    if (t === 'fav') {
      state.favCat = id; showList(favItems(id));
      if (focus) { var ff = $('grid').querySelector('.f') || $('cats').querySelector('.cat.on'); if (ff) ff.focus(); }
      return;
    }
    loadStreams(t, id).then(function (list) {
      if (state.type !== t || state.catId !== id) return;
      showList(list);
      if (focus) { var f = $('grid').querySelector('.f') || $('cats').querySelector('.cat.on'); if (f) f.focus(); }
    }).catch(function (e) { busy(false); $('grid').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function showList(list) {
    state.list = list; state.shown = 0; state.mode = itType() === 'live' ? 'rows' : 'posters';
    $('grid').className = state.mode; $('grid').innerHTML = '';
    if (!list.length) { $('grid').innerHTML = '<div class="empty">' + tr(state.type === 'fav' ? 'noFav' : 'noContent') + '</div>'; return; }
    renderMore(); $('content').scrollTop = 0;
  }
  function renderMore() {
    var old = $('grid').querySelector('.more'); if (old) old.parentNode.removeChild(old);
    var end = Math.min(state.shown + PAGE, state.list.length), h = '', weekAgo = Date.now() / 1000 - 7 * 86400, ty = itType();
    for (var i = state.shown; i < end; i++) {
      var s = state.list[i], img = itIcon(s), nm = String(s.name || '');
      var letter = esc(nm.replace(/^[^A-Za-z0-9\u0600-\u06FF]+/, '').charAt(0) || '•');
      var badge = '', nw = '';
      if (ty !== 'live' && s.rating && +s.rating > 0) badge = '<span class="badge">&#9733; ' + (+s.rating).toFixed(1) + '</span>';
      if (+(s.added || s.last_modified) > weekAgo) nw = '<span class="newb">' + tr('newb') + '</span>';
      var pct = getWatchPct(ty, s);
      var progHtml = pct > 0 ? '<div class="prog-wrap"><div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div><span class="prog-pct">' + pct + '%</span></div>' : '';
      h += '<button class="f item" data-i="' + i + '"><div class="img"><span class="ph">' + letter + '</span>' +
        (img ? '<img data-src="' + esc(img) + '" onerror="this.style.display=\'none\'">' : '') + badge + nw +
        '</div><span class="heart' + (isFav(ty, itId(ty, s)) ? ' on' : '') + '">&#9829;</span><div class="t">' + esc(nm) + '</div>' + progHtml + '</button>';
    }
    state.shown = end;
    if (end < state.list.length) h += '<button class="f btn more">' + tr('more') + ' (' + (state.list.length - end) + ')</button>';
    $('grid').insertAdjacentHTML('beforeend', h);
    lazy();
  }
  function lazy() {
    var c = $('content'), lim = c.scrollTop + c.clientHeight + 500, im = $('grid').querySelectorAll('img[data-src]');
    for (var i = 0; i < im.length; i++) {
      if (im[i].parentNode.parentNode.offsetTop > lim) break;
      im[i].src = im[i].getAttribute('data-src'); im[i].removeAttribute('data-src');
    }
  }
  var lazyT = null;
  $('content').addEventListener('scroll', function () { if (!lazyT) lazyT = setTimeout(function () { lazyT = null; lazy(); }, 120); });
  function prefetch() {
    if (!cfg || cfg.type !== 'xtream') return;
    var store2 = cache;
    ['live', 'movies', 'series'].forEach(function (t) {
      if (store2.cats[t]) return;
      api(ACT[t].cats).then(function (r) {
        if (cache !== store2 || !Array.isArray(r) || !r.length) return;
        store2.cats[t] = r;
        var id = String(r[0].category_id);
        return api(ACT[t].list, '&category_id=' + encodeURIComponent(id)).then(function (l) { if (Array.isArray(l)) store2.streams[t + ':' + id] = l; });
      }).catch(function () {});
    });
  }
  function doSearch() {
    var q = $('search').value.trim().toLowerCase(), t = state.type;
    if (!q) { if (state.catId !== null) openCat(state.catId, false); return; }
    $('crumb').textContent = tr('searchRes') + q;
    function flt(all) { showList(all.filter(function (s) { return String(s.name).toLowerCase().indexOf(q) !== -1; })); }
    if (t === 'fav') { flt(favItems(state.favCat)); return; }
    loadStreams(t, null).then(function (all) { if (state.type === t) flt(all); })
      .catch(function (e) { busy(false); $('grid').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function toggleCats(force) {
    var m = $('main'), hide = force === undefined ? !m.classList.contains('nocats') : force;
    m.classList.toggle('nocats', hide); store(K.cats, hide);
    $('btnCats').classList.toggle('on', !hide);
  }

  /* ---------- روابط التشغيل ---------- */
  function liveUrl(s, ext) { return cfg.host + '/live/' + cfg.user + '/' + cfg.pass + '/' + s.stream_id + '.' + ext; }
  function liveUrlFor(s) { return s._url || liveUrl(s, 'm3u8'); }
  function movieUrl(s, ext) { return s._url || (cfg.host + '/movie/' + cfg.user + '/' + cfg.pass + '/' + s.stream_id + '.' + (ext || s.container_extension || 'mp4')); }
  function epUrl(e) { return e.url || (cfg.host + '/series/' + cfg.user + '/' + cfg.pass + '/' + e.id + '.' + (e.ext || 'mp4')); }

  /* ---------- إشعار الجديد ---------- */
  function toast(t, ms) {
    var e = $('toast'); e.textContent = t; e.classList.remove('hidden');
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { e.classList.add('hidden'); }, ms || 9000);
  }
  function scanNew(list, since, out) {
    if (!Array.isArray(list)) return;
    var top = [];
    for (var i = 0; i < list.length; i++) {
      var ad = +(list[i].added || list[i].last_modified);
      if (ad > since) { out.n++; top.push({ a: ad, n: list[i].name }); }
    }
    top.sort(function (a, b) { return b.a - a.a; });
    for (var j = 0; j < top.length && out.names.length < 3; j++) out.names.push(top[j].n);
  }
  function checkNew() {
    if (!cfg || cfg.type !== 'xtream') return;
    var key = K.seen + '.' + acctKey(cfg), last = store(key), now = Math.floor(Date.now() / 1000);
    if (!last) { store(key, now); return; }
    if (now - last < 24 * 3600) return;
    var mv = { n: 0, names: [] }, sr = { n: 0, names: [] }, c = cfg;
    api('get_vod_streams', '', 120000).then(function (v) {
      scanNew(v, last, mv);
      return api('get_series', '', 120000);
    }).then(function (s) {
      scanNew(s, last, sr);
      if (cfg !== c) return;
      store(key, now);
      if (mv.n + sr.n > 0) {
        var parts = [];
        if (mv.n) parts.push(mv.n + ' ' + tr(mv.n === 1 ? 'movie1' : 'movieN'));
        if (sr.n) parts.push(sr.n + ' ' + tr(sr.n === 1 ? 'series1' : 'seriesN'));
        var nm = mv.names.concat(sr.names).slice(0, 3).join(' · ');
        toast(tr('newOnSrv') + parts.join(' ' + tr('and') + ' ') + (nm ? '  —  ' + nm : ''), 12000);
      }
    }).catch(function () {});
  }

  /* ---------- صفحة التفاصيل ---------- */
  var detGen = 0;
  function b64(s) { try { return decodeURIComponent(escape(atob(s))); } catch (e) { try { return atob(s); } catch (e2) { return s || ''; } } }
  function setPoster(url, live, nm) {
    var p = $('detPoster'); p.className = 'det-poster' + (live ? ' live' : '');
    var letter = esc(String(nm || '').replace(/^[^A-Za-z0-9\u0600-\u06FF]+/, '').charAt(0) || '•');
    p.innerHTML = '<span class="ph">' + letter + '</span>' + (url ? '<img src="' + esc(url) + '" onerror="this.style.display=\'none\'">' : '');
  }
  function metaOf(i) {
    var p = [], y = i.releasedate || i.releaseDate || i.release_date || '';
    if (y) p.push(String(y).slice(0, 4));
    if (i.genre) p.push(i.genre);
    if (+i.rating > 0) p.push('★ ' + (+i.rating).toFixed(1));
    if (i.duration) p.push(i.duration);
    return p.join(' · ');
  }
  function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function updImdbAndPraise(rt, inf) {
    var el = $('detImdb'), pr = $('detPraise');
    if (!el || !pr) return;
    var num = parseFloat(rt);
    if (!isNaN(num) && num > 0) {
      el.innerHTML = 'IMDb <b>' + num.toFixed(1) + '</b><span>/10</span>';
      el.classList.remove('hidden');
      var msg = num >= 7.5 ? tr('praiseTop') : (num >= 6.0 ? tr('praiseGood') : tr('praiseAvg'));
      var extraInfo = [];
      if (inf && inf.country) extraInfo.push(inf.country);
      if (inf && inf.tmdb_id) extraInfo.push('TMDb #' + inf.tmdb_id);
      if (inf && inf.youtube_trailer) extraInfo.push('Trailer Available');
      pr.textContent = msg + (extraInfo.length ? '  (' + extraInfo.join(' · ') + ')' : '');
      pr.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
      pr.classList.add('hidden');
    }
  }
  function fillInfo(i) {
    if (!i) return;
    var nm = i.name || i.title; if (nm) { det.name = nm; $('detTitle').textContent = nm; }
    var pic = i.movie_image || i.cover || i.cover_big || ''; if (pic) setPoster(pic, false, det.name);
    $('detMeta').textContent = metaOf(i);
    updImdbAndPraise(i.rating || (i.rating_5based ? (+i.rating_5based * 2) : 0), i);
    $('detPlot').textContent = i.plot || i.description || '';
    var ex = [];
    if (i.director) ex.push(tr('dirLbl') + clip(i.director, 80));
    if (i.cast || i.actors) ex.push(tr('castLbl') + clip(i.cast || i.actors, 150));
    $('detExtra').textContent = ex.join('   ');
  }
  function updDetButtons() {
    if (!det) return;
    $('btnPlay').innerHTML = '&#9654; ' + tr('play');
    var f = isFav(det.ty, itId(det.ty, det.s));
    $('btnFav').innerHTML = (f ? '&#9829; ' : '&#9825; ') + tr(f ? 'favRemove' : 'favAdd');
    if (det.seasons.length) { $('btnSeason').classList.remove('hidden'); $('btnSeason').textContent = tr('season') + ' ' + det.cur + '  ▾'; }
    else $('btnSeason').classList.add('hidden');
  }
  function initSeasons(eps) {
    var keys = Object.keys(eps);
    keys.sort(function (a, b) { return (+a) - (+b); });
    keys.forEach(function (k) { eps[k].sort(function (a, b) { return (a.ep || 0) - (b.ep || 0); }); });
    det.eps = eps; det.seasons = keys; det.cur = keys[0];
    renderEps(); updDetButtons();
  }
  function renderEps() {
    var list = (det.eps && det.eps[det.cur]) || [], h = '';
    det.epList = list;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      h += '<button class="f eprow" data-ep="' + i + '"><span class="en">E' + (e.ep || (i + 1)) + '</span><span class="et">' + esc(e.title) + '</span>' +
        (e.dur ? '<span class="ed">' + esc(e.dur) + '</span>' : '') + '</button>';
    }
    $('detEps').innerHTML = h || '<div class="empty">' + tr('noEps') + '</div>'; $('detEps').scrollTop = 0;
    updDetButtons();
  }
  function fmtHM(ts) { return fmtClockDate(new Date(+ts * 1000)); }
  function openDetail(ty, s, idx) {
    detFrom = document.activeElement;
    var g = ++detGen;
    det = { ty: ty, s: s, name: s.name, eps: null, seasons: [], cur: null, epList: [], ext: s.container_extension, ctx: state.list, ctxIdx: idx };
    setPoster(itIcon(s), ty === 'live', s.name);
    $('detTitle').textContent = s.name; $('detMeta').textContent = ''; $('detExtra').textContent = '';
    $('detPlot').textContent = ''; $('detEps').innerHTML = '';
    if (s.rating && +s.rating > 0 && ty !== 'live') { $('detMeta').textContent = '★ ' + (+s.rating).toFixed(1); updImdbAndPraise(s.rating, null); } else { updImdbAndPraise(0, null); }
    updDetButtons(); showScreen('detail'); $('btnPlay').focus();
    function ok() { return det && g === detGen; }
    if (ty === 'series' && s._eps) { initSeasons(s._eps); return; }
    if (cfg.type === 'm3u') return;
    var id = itId(ty, s);
    if (ty === 'movies') {
      api('get_vod_info', '&vod_id=' + encodeURIComponent(id)).then(function (r) {
        if (!ok()) return;
        if (r && r.movie_data && r.movie_data.container_extension) det.ext = r.movie_data.container_extension;
        fillInfo(r && r.info); if (!$('detPlot').textContent) $('detPlot').textContent = tr('noPlot');
      }).catch(function () { if (ok()) $('detPlot').textContent = tr('noPlot'); });
    } else if (ty === 'series') {
      api('get_series_info', '&series_id=' + encodeURIComponent(id)).then(function (r) {
        if (!ok()) return;
        fillInfo(r && r.info);
        var raw = (r && r.episodes) || {}, eps = {};
        var put = function (e, sn) {
          sn = String(sn || e.season || 1);
          (eps[sn] = eps[sn] || []).push({ id: e.id, title: e.title || '', ext: e.container_extension || 'mp4', ep: +e.episode_num || 0, season: +sn, dur: (e.info && e.info.duration) || '' });
        };
        if (Array.isArray(raw)) raw.forEach(function (grp) { if (Array.isArray(grp)) grp.forEach(function (e) { put(e, e.season); }); else put(grp, grp.season); });
        else Object.keys(raw).forEach(function (sn) { (raw[sn] || []).forEach(function (e) { put(e, sn); }); });
        initSeasons(eps);
        if (!$('detPlot').textContent) $('detPlot').textContent = tr('noPlot');
      }).catch(function () { if (ok()) $('detPlot').textContent = tr('noPlot'); });
    } else {
      api('get_short_epg', '&stream_id=' + encodeURIComponent(id) + '&limit=3').then(function (r) {
        if (!ok()) return;
        var l = (r && r.epg_listings) || [], lines = [];
        if (l[0]) lines.push(tr('nowLbl') + b64(l[0].title) + ' (' + fmtHM(l[0].start_timestamp) + ' – ' + fmtHM(l[0].stop_timestamp) + ')');
        if (l[1]) lines.push(tr('nextLbl') + b64(l[1].title) + ' (' + fmtHM(l[1].start_timestamp) + ')');
        $('detMeta').textContent = lines.join('   ');
        if (l[0] && l[0].description) $('detPlot').textContent = b64(l[0].description);
      }).catch(function () {});
    }
  }
  function closeDetail() {
    det = null; detGen++;
    showScreen('main');
    if (state.type === 'fav') {
      var pc = state.favCat; setType('fav', false); openCat(pc, false);
      var f0 = $('grid').querySelector('.f') || $('cats').querySelector('.cat.on'); if (f0) f0.focus();
      return;
    }
    updHearts();
    if (detFrom && document.body.contains(detFrom)) detFrom.focus();
    else { var f = $('grid').querySelector('.f'); if (f) f.focus(); }
  }
  function detPlay() {
    if (!det) return;
    var ty = det.ty, s = det.s, pk = progItemKey(ty, s);
    if (ty === 'live') { setWatchPct(pk, 100); startPlay(liveUrlFor(s), s.name, true, det.ctx, det.ctxIdx); play.progKey = pk; }
    else if (ty === 'movies') { startPlay(movieUrl(s, det.ext), det.name, false); play.progKey = pk; }
    else playEpisode(0);
  }
  function epTitle(name, e, i) { return name + ' · ' + tr('season') + ' ' + e.season + ' · ' + tr('episode') + ' ' + (e.ep || (i + 1)); }
  function playEpisode(i) {
    if (!det) return;
    var e = det.epList[i]; if (!e) return;
    var pk = progItemKey('series', det.s);
    startPlay(epUrl(e), epTitle(det.name, e, i), false, null, 0, { list: det.epList, index: i, name: det.name });
    play.progKey = pk;
  }
  function openSeasonMenu() {
    if (!det || !det.seasons.length) return;
    var items = [];
    det.seasons.forEach(function (sn) {
      items.push({ label: tr('season') + ' ' + sn + '   (' + det.eps[sn].length + ' ' + tr('episodes') + ')', on: sn === det.cur,
        run: function () { det.cur = sn; renderEps(); var f = $('detEps').querySelector('.f'); if (f) f.focus(); } });
    });
    openMenu(tr('season'), items, $('btnSeason'), $('ddmenu'));
  }
  function onItem(i) {
    var ty = itType(), s = state.list[i];
    vipPush(ty, s);
    if (ty !== 'live') { openDetail(ty, s, i); return; }
    var pk = progItemKey(ty, s); setWatchPct(pk, 100);
    startPlay(liveUrlFor(s), s.name, true, state.list, i); play.progKey = pk;
  }

  /* ---------- المشغل ---------- */
  var ICO_PLAY = '<svg viewBox="0 0 24 24" width="46" height="46" fill="#fff"><path d="M8 5v14l11-7z"/></svg>';
  var ICO_PAUSE = '<svg viewBox="0 0 24 24" width="46" height="46" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
  var osdTimer = null, msgTimer = null, menu = { open: false, items: [], opener: null, el: null };

  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60; return (h ? h + ':' + two(m) : m) + ':' + two(sec); }
  function say(m) { var e = $('playerMsg'); e.textContent = m; e.classList.remove('hidden'); clearTimeout(msgTimer); msgTimer = setTimeout(function () { e.classList.add('hidden'); }, 3500); }
  function playerOpen() { return !$('player').classList.contains('hidden'); }
  function pbFocused() { var a = document.activeElement; return !!(a && a.classList && (a.classList.contains('pb') || a.classList.contains('pm'))); }
  function updPlayBtn() { $('pbPlay').innerHTML = $('video').paused ? ICO_PLAY : ICO_PAUSE; }

  function showOsd(focusPlay) {
    $('osd').classList.remove('hidden'); updPlayBtn();
    clearTimeout(osdTimer);
    osdTimer = setTimeout(function () { if (!menu.open) hideOsd(); }, 6000);
    if (focusPlay) $('pbPlay').focus();
  }
  function hideOsd() {
    closeMenu(true); $('osd').classList.add('hidden');
    if (pbFocused()) document.activeElement.blur();
  }
  function startPlay(url, title, live, list, index, ep) {
    lastFocus = document.activeElement;
    play.live = live; play.list = list || null; play.index = index || 0; play.ep = ep || null;
    $('player').classList.remove('hidden');
    load(url, title);
  }
  function load(url, title) {
    var v = $('video');
    play.url = url; play.master = url; play.triedTs = false; play.title = title;
    $('osd').classList.toggle('live', play.live);
    $('osdTitle').textContent = title; $('osdFill').style.width = '0';
    $('osdTime').textContent = play.live ? tr('liveLbl') : '';
    showOsd(false);
    v.src = url; safePlay(v);
  }
  function closePlayer() {
    if (!playerOpen()) return;
    var v = $('video');
    savePos(); updPosterBars(); hideOsd();
    v.pause(); v.removeAttribute('src'); v.load();
    $('player').classList.add('hidden');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function progItemKey(ty, s) {
    if (!s) return '';
    return ty + ':' + (s._url || s.series_id || s.stream_id || s.name || '');
  }
  function getWatchPct(ty, s) {
    var pr = store(K.prog) || {};
    var val = pr[progItemKey(ty, s)];
    return val ? Math.min(100, Math.max(1, Math.round(val))) : 0;
  }
  function setWatchPct(key, pct) {
    if (!key) return;
    var pr = store(K.prog) || {};
    pr[key] = Math.min(100, Math.max(1, Math.round(pct)));
    var ks = Object.keys(pr); if (ks.length > 300) delete pr[ks[0]];
    store(K.prog, pr);
  }
  function updPosterBars() {
    var els = $('grid').querySelectorAll('.item[data-i]'), ty = itType();
    for (var i = 0; i < els.length; i++) {
      var s = state.list[+els[i].getAttribute('data-i')];
      if (!s) continue;
      var pct = getWatchPct(ty, s);
      if (pct > 0) {
        var pw = els[i].querySelector('.prog-wrap');
        if (!pw) {
          els[i].insertAdjacentHTML('beforeend', '<div class="prog-wrap"><div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div><span class="prog-pct">' + pct + '%</span></div>');
        } else {
          pw.querySelector('.prog-fill').style.width = pct + '%';
          pw.querySelector('.prog-pct').textContent = pct + '%';
        }
      }
    }
  }
  function savePos() {
    var v = $('video');
    if (play.live) {
      if (play.progKey) setWatchPct(play.progKey, 100);
      return;
    }
    if (v.duration && v.currentTime > 3) {
      var pct = Math.round((v.currentTime / v.duration) * 100);
      if (play.progKey) setWatchPct(play.progKey, pct);
      if (v.currentTime > 20 && v.currentTime < v.duration - 30) {
        var p = store(K.pos) || {}; p[play.url] = v.currentTime;
        var ks = Object.keys(p); if (ks.length > 200) delete p[ks[0]];
        store(K.pos, p);
      }
    }
  }
  function zap(d) {
    if (!play.live || !play.list) return;
    var n = play.index + d; if (n < 0 || n >= play.list.length) return;
    play.index = n; load(liveUrlFor(play.list[n]), play.list[n].name);
  }
  function seek(d) { var v = $('video'); if (!play.live) { v.currentTime = Math.max(0, v.currentTime + d); showOsd(false); } }
  function safePlay(v) { try { var r = v.play(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function togglePlay() { var v = $('video'); if (v.paused) safePlay(v); else v.pause(); }

  function initVideo() {
    var v = $('video');
    v.addEventListener('timeupdate', function () {
      if (!play.live && v.duration) {
        $('osdFill').style.width = (v.currentTime / v.duration * 100) + '%';
        $('osdTime').textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
      }
    });
    v.addEventListener('loadedmetadata', function () {
      if (play.live) return;
      var p = store(K.pos), tm = p && p[play.url];
      if (tm) { v.currentTime = tm; say(tr('resume') + fmt(tm)); }
    });
    v.addEventListener('play', updPlayBtn); v.addEventListener('pause', updPlayBtn);
    v.addEventListener('waiting', function () { say(tr('buffering')); });
    v.addEventListener('playing', function () { $('playerMsg').classList.add('hidden'); });
    v.addEventListener('ended', function () {
      if (play.live) return;
      if (play.ep && play.ep.index + 1 < play.ep.list.length) {
        play.ep.index++; var e = play.ep.list[play.ep.index];
        load(epUrl(e), epTitle(play.ep.name, e, play.ep.index)); return;
      }
      closePlayer();
    });
    v.addEventListener('error', function () {
      if (play.live && !play.triedTs && cfg && cfg.type === 'xtream' && /\.m3u8$/.test(play.url)) {
        play.triedTs = true; play.url = play.url.replace(/\.m3u8$/, '.ts'); play.master = play.url; v.src = play.url; safePlay(v); return;
      }
      say(tr('cantPlay'));
    });
  }

  /* قوائم منسدلة (الجودة / الصوت / المواسم) */
  function openMenu(title, items, opener, el) {
    menu.open = true; menu.items = items; menu.opener = opener; menu.el = el || $('pmenu');
    var h = '<div class="pm-title">' + esc(title) + '</div>';
    for (var i = 0; i < items.length; i++) h += '<button class="f pm' + (items[i].on ? ' on' : '') + '" data-i="' + i + '">' + esc(items[i].label) + '</button>';
    menu.el.innerHTML = h; menu.el.classList.remove('hidden');
    clearTimeout(osdTimer);
    var f = menu.el.querySelector('.pm.on') || menu.el.querySelector('.pm'); if (f) f.focus();
  }
  function closeMenu(noFocus) {
    if (!menu.open) return;
    menu.open = false; menu.el.classList.add('hidden');
    if (!noFocus && menu.opener) menu.opener.focus();
    if (playerOpen()) showOsd(false);
  }
  function parseMaster(text, base) {
    var lines = text.split(/\r?\n/), out = [], origin = (base.match(/^https?:\/\/[^\/]+/) || [''])[0], dir = base.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf('#EXT-X-STREAM-INF') !== 0) continue;
      var bw = (lines[i].match(/BANDWIDTH=(\d+)/) || [0, 0])[1], rs = lines[i].match(/RESOLUTION=(\d+)x(\d+)/), uri = '';
      for (var j = i + 1; j < lines.length; j++) { if (lines[j] && lines[j].charAt(0) !== '#') { uri = lines[j].trim(); break; } }
      if (!uri) continue;
      var abs = /^https?:/i.test(uri) ? uri : (uri.charAt(0) === '/' ? origin + uri : dir + uri);
      out.push({ bw: +bw, h: rs ? +rs[2] : 0, url: abs });
    }
    out.sort(function (a, b) { return a.bw - b.bw; });
    return out;
  }
  function openQuality(btn) {
    if (!play.live || !/\.m3u8/.test(play.master)) { say(tr('qualOnly')); return; }
    say(tr('qualRead'));
    xhr(play.master, 15000, true).then(function (r) {
      var vs = parseMaster(r.text, r.url);
      if (vs.length < 2) { say(tr('qualOne')); return; }
      var v = $('video'), items = [{ label: tr('qualAuto'), url: play.master, on: play.url === play.master }];
      for (var i = 0; i < vs.length; i++) {
        var lb = (vs[i].h ? vs[i].h + 'p' : Math.round(vs[i].bw / 1000) + ' kbps') + (vs[i].bw ? '  (' + (vs[i].bw / 1e6).toFixed(1) + ' Mbps)' : '');
        if (i === 0) lb += '  ' + tr('qLow');
        if (i === vs.length - 1) lb += '  ' + tr('qHigh');
        items.push({ label: lb, url: vs[i].url, on: play.url === vs[i].url });
      }
      items.forEach(function (it) { it.run = function () { play.url = it.url; v.src = it.url; safePlay(v); say(tr('qDone')); }; });
      openMenu(tr('qTitle'), items, btn);
    }).catch(function () { say(tr('qFail')); });
  }
  function openAudio(btn) {
    var at = $('video').audioTracks;
    if (!at || at.length < 2) { say(tr('noAudio')); return; }
    var items = [];
    for (var i = 0; i < at.length; i++) (function (i) {
      var tk = at[i], lb = tk.label || tk.language || (tr('track') + ' ' + (i + 1));
      if (tk.label && tk.language) lb += '  (' + tk.language + ')';
      items.push({ label: lb, on: !!tk.enabled, run: function () { for (var j = 0; j < at.length; j++) at[j].enabled = (j === i); say(tr('audioDone')); } });
    })(i);
    openMenu(tr('audioTitle'), items, btn);
  }
  function pbAction(act, btn) {
    if (act === 'rew') seek(-10);
    else if (act === 'fwd') seek(30);
    else if (act === 'play') { togglePlay(); showOsd(false); }
    else if (act === 'stop' || act === 'back') closePlayer();
    else if (act === 'quality') openQuality(btn);
    else if (act === 'audio') openAudio(btn);
  }
  function playerKey(k, e) {
    var v = $('video');
    if (menu.open || pbFocused()) {
      if (k === 37) { e.preventDefault(); showOsd(false); if (!menu.open) move('left'); }
      else if (k === 39) { e.preventDefault(); showOsd(false); if (!menu.open) move('right'); }
      else if (k === 38) { e.preventDefault(); move('up'); }
      else if (k === 40) { e.preventDefault(); move('down'); }
      else if (k === 415) { e.preventDefault(); safePlay(v); }
      else if (k === 19) { e.preventDefault(); v.pause(); }
      else if (k === 413) { e.preventDefault(); closePlayer(); }
      return;
    }
    e.preventDefault();
    if (k === 13) showOsd(true);
    else if (k === 415 || k === 179) { togglePlay(); showOsd(false); }
    else if (k === 19) { v.pause(); showOsd(false); }
    else if (k === 413) closePlayer();
    else if (k === 39 || k === 417) seek(30);
    else if (k === 37 || k === 412) seek(-10);
    else if (k === 38 || k === 427) { if (play.live) zap(-1); else showOsd(true); }
    else if (k === 40 || k === 428) { if (play.live) zap(1); else showOsd(true); }
  }

  /* ---------- الإعدادات ---------- */
  var SBC = [['white', '#ffffff', 'cWhite'], ['black', '#000000', 'cBlack'], ['yellow', '#ffd400', 'cYellow'], ['cyan', '#00e5ff', 'cCyan'], ['green', '#3dff7a', 'cGreen'], ['red', '#ff5252', 'cRed']];
  function use24() { return store(K.h24) === true; }
  function sbColor() { return store(K.sbc) || 'white'; }
  function sbOn() { return store(K.sbshow) !== false; }
  function fmtClockDate(d) {
    var h = d.getHours(), m = two(d.getMinutes());
    if (use24()) return two(h) + ':' + m;
    return (h % 12 || 12) + ':' + m + ' ' + tr(h >= 12 ? 'pm' : 'am');
  }
  function applySpeedbar() {
    var tb = $('topbar'), c = sbColor(), hex = '#ffffff';
    for (var i = 0; i < SBC.length; i++) if (SBC[i][0] === c) hex = SBC[i][1];
    tb.style.color = hex; tb.style.opacity = '0.85';
    tb.style.textShadow = c === 'black' ? '0 0 4px rgba(255,255,255,.75)' : '0 0 4px rgba(0,0,0,.85)';
    tb.style.display = sbOn() ? 'flex' : 'none';
  }
  function optBtn(key, val, label, on, extra) {
    return '<button class="f opt' + (on ? ' on' : '') + (extra ? ' ' + extra : '') + '" data-set="' + key + '" data-val="' + val + '">' + label + '</button>';
  }
  function showSettings() { showScreen('settings'); renderSettings(setSec); var f = $('setSecs').querySelector('.sec.on') || $('btnBackSet'); f.focus(); }
  function sbSizeVal() { return store(K.sbsize) || '18px'; }
  function applySbSize() {
    document.documentElement.style.setProperty('--sb-size', sbSizeVal());
  }
  var SEC_ICONS = { general: 'M4 7h16M4 12h16M4 17h16', ui: 'M4 4h7v16H4zM15 4h5v7h-5zM15 15h5v5h-5z',  themes: 'M12 3a9 9 0 1 0 0 18c3 0 1-4 4-4h2c4 0 3-14-6-14z', time: 'M12 3a9 9 0 1 0 .1 0M12 7v5l4 2', speedbar: 'M4 19V11M10 19V5M16 19v-6M21 19V8', speedtest: 'M4 17a8 8 0 1 1 16 0M12 17l4-6', subinfo: 'M3 6h18v12H3zM3 10h18', devinfo: 'M3 5h18v11H3zM8 20h8', contact: 'M4 5h16v14H4zM4 6l8 7 8-7', about: 'M12 3a9 9 0 1 0 .1 0M12 11v6M12 7v.5', update: 'M20 12a8 8 0 1 1-3-6M18 2v5h-5', cleardata: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13' };
  function secIcon(id) { return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + SEC_ICONS[id] + '"/></svg>'; }
  var LOG = [
    ['3.0.58', 'تحديثات موقّعة رقميًا لحماية التطبيق، وإشعار واضح بعد كل تحديث', 'Digitally signed updates for protection, and a clear notice after every update'],
    ['3.0.0', 'تصميمين حسب الملفات، إصلاح التنقل والمفضلة، إيقاف الراديو', 'Designs from your files, navigation and favorites fixes, radio auto stop'],
    ['2.9.0', 'واجهة ثالثة: VIP دوري الأبطال', 'Third home: VIP Champions'],
    ['2.8.0', 'واجهة EL HANA VIP: ماتشات ومواقيت صلاة وراديو وأطفال', 'EL HANA VIP home: matches, prayer times, radio, kids'],
    ['2.7.1', 'إصلاح ظهور الشاشة بدون تنسيق وتسريع المظهر', 'Fixed unstyled screen, faster appearance page'],
    ['2.7.0', 'دمج المظهر والواجهة، ضبط أبعاد الخلفية، القنوات قائمة، شبكة أكبر', 'Merged appearance, background fit, channel list, bigger grid'],
    ['2.6.0', 'واجهتا الهولوجرام والشبكة الذهبية وشكل جديد للإعدادات', 'Hologram and golden grid, new settings look'],
    ['2.5.2', 'إصلاح الخروج وزر الرئيسية وأشكال للواجهة', 'Exit and Home fixes, home styles'],
    ['2.4.0', 'تنقل أسرع، الزر الأحمر للمفضلة، صور أكبر', 'Faster navigation, red favorite button, bigger art']
  ];
  function renderSettings(sec) {
    renderPanel(sec);
    var panel = $('setPanel'), ar = LANG === 'ar', h = '', i;
    if (sec === 'ui' || sec === 'themes') {
      var subs = [['ui', ar ? 'أشكال الواجهة' : 'Layouts'], ['themes', ar ? 'الألوان والخلفية' : 'Colors and background']];
      for (i = 0; i < 2; i++) h += '<button class="f sec subsec' + (subs[i][0] === sec ? ' on' : '') + '" data-sec="' + subs[i][0] + '">' + subs[i][1] + '</button>';
      if (sec === 'themes') {
        var F = [['cover', 'ملء الشاشة', 'Fill'], ['contain', 'الصورة كاملة', 'Fit'], ['stretch', 'تمديد', 'Stretch']];
        var o = '<div class="setrow"><div class="setlbl">' + (ar ? 'أبعاد صورة الخلفية' : 'Background size') + '</div><div class="opts">';
        for (i = 0; i < F.length; i++) o += optBtn('fit', F[i][0], F[i][ar ? 1 : 2], curFit() === F[i][0]);
        panel.insertAdjacentHTML('afterbegin', o + '</div></div>');
        var nav = $('setSecs').querySelector('[data-sec="ui"]'); if (nav) nav.classList.add('on');
      }
      panel.insertAdjacentHTML('afterbegin', '<div class="subtabs">' + h + '</div>');
    } else if (sec === 'update') {
      h = '<div class="info-card"><b>' + (ar ? 'سجل التحديثات' : 'Update history') + '</b>';
      for (i = 0; i < LOG.length; i++) h += '<div><b>' + LOG[i][0] + '</b><br>' + LOG[i][ar ? 1 : 2] + '</div>';
      panel.insertAdjacentHTML('beforeend', h + '</div>');
    }
  }
  function curFit() { return store('elhana.fit') || 'cover'; }
  function applyFit() {
    var st = document.body.style, f = curFit();
    st.backgroundSize = f === 'stretch' ? '100% 100%' : f;
    st.backgroundPosition = 'center'; st.backgroundRepeat = 'no-repeat';
  }
  function renderPanel(sec) {
    setSec = sec;
    var secs = [['general', 'secGeneral'], ['ui', 'secUi'], ['time', 'secTime'], ['speedbar', 'secSpeedbar'], ['speedtest', 'secSpeedtest'], ['subinfo', 'secSubInfo'], ['devinfo', 'secDevInfo'], ['contact', 'secContact'], ['about', 'secAbout'], ['update', 'secUpdate'], ['cleardata', 'secClearData']], h = '', p = '', i;
    for (i = 0; i < secs.length; i++) h += '<button class="f sec' + (secs[i][0] === sec ? ' on' : '') + '" data-sec="' + secs[i][0] + '">' + secIcon(secs[i][0]) + '<span>' + tr(secs[i][1]) + '</span></button>';
    $('setSecs').innerHTML = h;
    if (sec === 'general') {
      p = '<div class="setrow"><div class="setlbl">' + tr('language') + '</div><div class="opts">' + optBtn('lang', 'ar', 'العربية', LANG === 'ar') + optBtn('lang', 'en', 'English', LANG === 'en') + '</div></div>' +
        '<div class="setrow"><div class="setlbl">' + tr('sound') + '</div><div class="opts">' + optBtn('sound', '1', tr('on'), soundOn) + optBtn('sound', '0', tr('off'), !soundOn) + '</div></div>';
    } else if (sec === 'ui') {
      var U = [['portal', 'هولوجرام المستقبل', 'Hologram'], ['bento', 'الشبكة الذهبية', 'Golden grid'], ['hive', 'خلية النحل', 'Hive'], ['orbit', 'الكواكب', 'Planets'], ['blade', 'الشفرات', 'Blades'], ['classic', 'الكلاسيكي', 'Classic'], ['vip', 'EL HANA VIP', 'EL HANA VIP'], ['pro', 'VIP دوري الأبطال', 'VIP Champions']];
      p = '<div class="setrow"><div class="setlbl">' + tr('secUi') + '</div><div class="opts">';
      for (i = 0; i < U.length; i++) p += optBtn('ui', U[i][0], U[i][LANG === 'ar' ? 1 : 2], curUi() === U[i][0]);
      p += '</div></div>';
    } else if (sec === 'themes') {
      var curTh = store(K.theme) || 'default';
      p = '<div class="setrow"><div class="setlbl">' + tr('themeChoose') + '</div><div class="theme-grid">';
      for (i = 0; i < THEMES.length; i++) {
        var th = THEMES[i];
        var bgStyle = th.img ? ('background-image:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.78)),url(\'' + th.img.replace('w=1600', 'w=360').replace('width=1600', 'width=360') + '\');') : ('background:linear-gradient(135deg,' + th.bg1 + ',' + th.ac + ');');
        p += '<button class="f theme-btn' + (th.id === curTh ? ' on' : '') + '" data-theme="' + th.id + '" style="' + bgStyle + '">' + esc(tr(th.name)) + '</button>';
      }
      p += '</div></div><div class="setrow"><div class="opts"><button class="f btn small" id="btnSetBgPick">' + tr('changeBgBtn') + '</button><button class="f btn small" id="btnSetBgReset" style="margin:0 14px">' + tr('bgResetBtn') + '</button></div></div>';
    } else if (sec === 'time') {
      p = '<div class="setrow"><div class="setlbl">' + tr('clockFmt') + '</div><div class="opts">' + optBtn('h24', '0', tr('h12'), !use24()) + optBtn('h24', '1', tr('h24'), use24()) + '</div></div>' +
        '<div class="setrow"><div class="opts"><button class="f btn small" id="btnTimeSync">' + tr('timeSync') + '</button><button class="f btn small" id="btnTimeReset" style="margin:0 12px">' + tr('timeReset') + '</button></div></div>' +
        '<div class="setrow"><div class="setlbl" id="timeSyncMsg">' + tr('nowTime') + fmtClockDate(nowDate()) + '</div></div>';
    } else if (sec === 'speedbar') {
      var szCur = sbSizeVal();
      p = '<div class="setrow"><div class="setlbl">' + tr('sbShow') + '</div><div class="opts">' + optBtn('sbshow', '1', tr('on'), sbOn()) + optBtn('sbshow', '0', tr('off'), !sbOn()) + '</div></div>' +
        '<div class="setrow"><div class="setlbl">' + tr('sbSize') + '</div><div class="opts">' +
        optBtn('sbsize', '15px', tr('szSmall'), szCur === '15px') +
        optBtn('sbsize', '18px', tr('szMed'), szCur === '18px') +
        optBtn('sbsize', '22px', tr('szLarge'), szCur === '22px') +
        optBtn('sbsize', '26px', tr('szXL'), szCur === '26px') + '</div></div>' +
        '<div class="setrow"><div class="setlbl">' + tr('sbColor') + '</div><div class="opts">';
      for (i = 0; i < SBC.length; i++) p += optBtn('sbc', SBC[i][0], '<i style="background:' + SBC[i][1] + '"></i>' + tr(SBC[i][2]), sbColor() === SBC[i][0], 'sw');
      p += '</div><div class="warn-box">' + esc(tr('sbPkgWarn')) + '</div></div>';
    } else if (sec === 'subinfo') {
      var expStr = '—';
      if (info && info.exp_date && +info.exp_date > 0) {
        var ed = new Date(+info.exp_date * 1000);
        expStr = ed.getFullYear() + '/' + two(ed.getMonth() + 1) + '/' + two(ed.getDate());
      }
      p = '<div class="info-card">' +
        '<div><b>' + tr('subType') + ':</b> ' + esc(cfg ? (cfg.type === 'm3u' ? 'M3U Playlist' : 'Xtream Codes') : '—') + '</div>' +
        '<div><b>' + tr('subUser') + ':</b> ' + esc((info && info.username) || (cfg && cfg.user) || '—') + '</div>' +
        '<div><b>' + tr('subStatus') + ':</b> ' + esc((info && info.status) || (cfg ? 'Active' : '—')) + '</div>' +
        '<div><b>' + tr('subExp') + ':</b> ' + esc(expStr) + '</div>' +
        '<div><b>' + tr('subMaxConn') + ':</b> ' + esc((info && info.max_connections) || '—') + '</div>' +
        '<div><b>' + tr('subActiveConn') + ':</b> ' + esc((info && info.active_cons) || '—') + '</div>' +
        '<div style="direction:ltr;text-align:start"><b>' + tr('subServer') + ':</b> ' + esc((cfg && (cfg.host || cfg.url)) || '—') + '</div>' +
        '</div>';
    } else if (sec === 'devinfo') {
      var usedBytes = 0;
      try { for (var k in localStorage) if (localStorage.hasOwnProperty(k)) usedBytes += (localStorage[k] || '').length * 2; } catch (e) {}
      var usedKb = Math.max(1, Math.round(usedBytes / 1024)) + ' KB';
      p = '<div class="info-card">' +
        '<div><b>' + tr('devAppVer') + ':</b> ' + esc(window.EH_VER || '2.2.0') + '</div>' +
        '<div><b>' + tr('devPlatform') + ':</b> ' + (window.tizen ? 'Samsung Tizen' : 'LG webOS') + ' Smart TV</div>' +
        '<div><b>' + tr('devRes') + ':</b> ' + window.innerWidth + ' × ' + window.innerHeight + ' (Full HD)</div>' +
        '<div><b>' + tr('devLang') + ':</b> ' + esc(navigator.language || LANG) + '</div>' +
        '<div><b>' + tr('devNet') + ':</b> ' + (navigator.onLine ? 'Online ✅' : 'Offline ❌') + '</div>' +
        '<div><b>' + tr('devStorage') + ':</b> ' + usedKb + '</div>' +
        '</div>';
    } else if (sec === 'contact') {
      p = '<div class="info-card">' +
        '<div style="margin-bottom:16px;color:#fff;font-weight:700">' + esc(tr('contactTitle')) + '</div>' +
        '<div><b>' + tr('contactDevLbl') + ':</b> El Hana IPTV</div>' +
        '<div style="direction:ltr;text-align:start"><b>' + tr('contactEmailLbl') + ':</b> alifathy320@gmail.com</div>' +
        '<div style="direction:ltr;text-align:start"><b>' + tr('contactPhoneLbl') + ':</b> 01554770355</div>' +
        '</div>';
    } else if (sec === 'about') {
      p = '<div class="info-card" style="white-space:pre-line">' + esc(tr('aboutText')) + '</div>';
    } else if (sec === 'cleardata') {
      p = '<div class="info-card" style="margin-bottom:24px">' + esc(tr('clearWarn')) + '</div>' +
        '<button class="f btn" id="btnClearAllData" style="width:auto;display:inline-block;background:linear-gradient(135deg,#e0245e,#991b1b)">' + tr('clearBtn') + '</button>';
    } else if (sec === 'update') {
      var curV = (window.EH_VER || '2.2.0') + (window.EH_OTA ? ' (OTA)' : '');
      p = '<div class="setrow"><div class="setlbl">' + tr('updVer') + ': <b>' + esc(curV) + '</b></div></div>' +
        '<div class="setrow"><div class="opts"><button class="f btn" id="btnUpdCheck" style="width:auto;display:inline-block">' + tr('updCheck') + '</button>' +
        '<button class="f btn small" id="btnUpdReset" style="margin:0 16px">' + tr('updReset') + '</button></div></div>' +
        '<div class="setrow"><div class="setlbl" id="updMsg" style="color:#9db9ff">' + esc(updStateMsg) + '</div></div>';
    } else {
      p = '<div class="setrow"><div class="opts"><button class="f btn" id="btnSpeed" style="width:auto;display:inline-block">' + tr(st.running ? 'stRunning' : 'stStart') + '</button>' +
        '<button class="f btn small" id="btnSpeedStop" style="margin:0 16px;background:rgba(255,77,109,.25);border:1px solid rgba(255,77,109,.5)">' + tr('stStop') + '</button></div></div>' +
        '<div class="stres"><div class="stbox"><span>' + tr('stPing') + '</span><b id="stPing">' + st.ping + '</b></div>' +
        '<div class="stbox"><span>' + tr('stDown') + '</span><b id="stDown">' + st.down + '</b></div>' +
        '<div class="stbox"><span>' + tr('stUp') + '</span><b id="stUp">' + st.up + '</b></div></div>' +
        '<div class="setlbl" id="stMsg">' + st.msg + '</div><div class="stnote">' + tr('stNote') + '</div>';
    }
    $('setPanel').innerHTML = p;
  }
  function curUi() { return store('elhana.ui') || 'classic'; }
  function applyUi() { document.body.setAttribute('data-ui', curUi()); }
  function applySetting(key, val) {
    if (key === 'fit') { store('elhana.fit', val); applyFit(); }
    else if (key === 'ui') { store('elhana.ui', val); applyUi(); }
    else if (key === 'lang') { LANG = val; store(K.lang, LANG); applyLang(); }
    else if (key === 'sound') { soundOn = val === '1'; store(K.snd, soundOn); if (soundOn) tick(); }
    else if (key === 'h24') { store(K.h24, val === '1'); updSpeed(); }
    else if (key === 'sbshow') { store(K.sbshow, val === '1'); applySpeedbar(); }
    else if (key === 'sbc') { store(K.sbc, val); applySpeedbar(); }
    else if (key === 'sbsize') { store(K.sbsize, val); applySbSize(); }
    renderSettings(setSec);
    var el = $('setPanel').querySelector('[data-set="' + key + '"][data-val="' + val + '"]'); if (el) el.focus();
  }

  /* ---------- مزامنة الوقت ---------- */
  function syncTime(manual) {
    if (manual && $('timeSyncMsg')) $('timeSyncMsg').textContent = tr('timeSyncing');
    var urls = ['https://speed.cloudflare.com/__down?bytes=0&t=' + Date.now(), 'https://api.github.com/zen?t=' + Date.now()];
    var i = 0;
    function tryNext() {
      if (i >= urls.length) {
        if (manual && $('timeSyncMsg')) $('timeSyncMsg').textContent = tr('timeSyncFail');
        return;
      }
      var u = urls[i++], x = new XMLHttpRequest(), t0 = Date.now();
      x.open('GET', u, true); x.timeout = 8000;
      x.onload = function () {
        var hdr = x.getResponseHeader('Date');
        if (hdr) {
          var srv = Date.parse(hdr);
          if (!isNaN(srv)) {
            timeOffset = (srv + Math.round((Date.now() - t0) / 2)) - Date.now();
            store(K.toff, timeOffset);
            updSpeed();
            if (manual && $('timeSyncMsg')) $('timeSyncMsg').textContent = tr('timeSynced') + ' — ' + fmtClockDate(nowDate());
            return;
          }
        }
        tryNext();
      };
      x.onerror = x.ontimeout = tryNext;
      x.send();
    }
    tryNext();
  }
  function resetTimeOffset() {
    timeOffset = 0; store(K.toff, 0); updSpeed();
    if ($('timeSyncMsg')) $('timeSyncMsg').textContent = tr('nowTime') + fmtClockDate(nowDate());
  }

  /* ---------- التحديث من بعيد (مخفي ومشفر) ---------- */
  var _U2 = atob('aHR0cHM6Ly9hbGlmYXRoeTIuZ2l0aHViLmlvL2VsaGFuYQ==');
  var APP_VER = '3.0.58';
  var updStateMsg = '';
  function setUpdMsg(t) { updStateMsg = t || ''; var e = $('updMsg'); if (e) e.textContent = updStateMsg; }
  function cmpVer(a, b) {
    var x = String(a).split('.'), y = String(b).split('.'), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) { var p = +x[i] || 0, q = +y[i] || 0; if (p !== q) return p > q ? 1 : -1; }
    return 0;
  }
  /* EH-VERIFY-BEGIN  (توقيع التحديثات: ECDSA P-256 / SHA-256) */
  var EH_PUB = 'BJl06z/0t+JUCXYtoJrDBio4oTkcfJFsHgKvTDoGBNVe4m25YyScD57NU3A8MqLCCOxrQrULN7gXUV3kMwR7mSM=';
  var EH_NAMES = ['app.js', 'index.html', 'style.css'];
  function ehUtf8(s) {
    if (window.TextEncoder) return new TextEncoder().encode(s);
    var b = unescape(encodeURIComponent(s)), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function ehB64(s) { var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }
  function ehHex(buf) { var v = new Uint8Array(buf), h = ''; for (var i = 0; i < v.length; i++) h += (v[i] < 16 ? '0' : '') + v[i].toString(16); return h; }
  var ehWhy = '';   // سبب الرفض (للتشخيص): C=لا يوجد WebCrypto، M=بيانات ناقصة، L=طول المفتاح/التوقيع، H=ملف مختلف عن version.json، I=خطأ تقني، S=توقيع غير صالح
  function ehVerify(version, texts, meta) {
    ehWhy = '';
    return new Promise(function (resolve) {
      function no(w) { ehWhy = w; resolve(false); }
      try {
        var subtle = window.crypto && window.crypto.subtle;
        if (!subtle) { no('C'); return; }
        if (!meta || typeof meta.sig !== 'string' || !/^\d+(\.\d+){1,3}$/.test(String(version))) { no('M'); return; }
        var pub = ehB64(EH_PUB), sig = ehB64(meta.sig);
        if (pub.length !== 65 || pub[0] !== 4 || sig.length !== 64) { no('L'); return; }
        Promise.all(EH_NAMES.map(function (n) {
          var t = String(texts[n] || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
          return subtle.digest('SHA-256', ehUtf8(t)).then(ehHex);
        })).then(function (hs) {
          for (var j = 0; j < EH_NAMES.length; j++) if (meta.files && meta.files[EH_NAMES[j]] && meta.files[EH_NAMES[j]] !== hs[j]) { ehWhy = 'H:' + EH_NAMES[j]; return false; }
          var m = 'elhana-ota-v1\n' + version + '\n' + EH_NAMES.map(function (n, i) { return n + ':' + hs[i]; }).join('\n');
          return subtle.importKey('raw', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']).then(function (k) {
            return subtle.verify({ name: 'ECDSA', hash: { name: 'SHA-256' } }, k, sig, ehUtf8(m));
          });
        }).then(function (ok) { if (ok !== true && !ehWhy) ehWhy = 'S'; resolve(ok === true); }, function () { no('I'); });
      } catch (e) { no('I'); }
    });
  }
  /* EH-VERIFY-END */
  function tryFetchOta(base, manual) {
    var curV = (window.EH_VER && cmpVer(window.EH_VER, APP_VER) > 0) ? window.EH_VER : APP_VER;
    var ver = null, files = {}, meta = null;
    return xhr(base + '/version.json?t=' + nowMs(), 15000).then(function (r) {
      meta = r; ver = r && r.version;
      if (!ver || !/^\d+(\.\d+){1,3}$/.test(String(ver))) throw new Error('v');
      if (cmpVer(ver, curV) <= 0) { if (manual) setUpdMsg(tr('updLatest')); return 'latest'; }
      var names = ['index.html', 'style.css', 'app.js'], chain = Promise.resolve();
      names.forEach(function (n) {
        chain = chain.then(function () { return xhr(base + '/' + n + '?t=' + nowMs(), 60000, true).then(function (x) { files[n] = x.text; }); });
      });
      return chain.then(function () {
        if (!files['app.js'] || files['app.js'].length < 2000 || !files['style.css'] || files['style.css'].length < 500 || !/<body/i.test(files['index.html'] || '')) throw new Error('bad');
        return ehVerify(ver, files, meta).then(function (ok) {
          if (!ok) { if (manual) setUpdMsg(tr('updBadSig') + ' [' + ehWhy + ' K:' + EH_PUB.slice(0, 6) + ']'); return 'rejected'; }
          store('elhana.ota', { version: ver, index: files['index.html'], css: files['style.css'], js: files['app.js'], sig: meta.sig });
          if (manual) { setUpdMsg(tr('updDone')); setTimeout(function () { location.reload(); }, 1200); }
          else notifyUpdReady(ver);
          return 'updated';
        });
      });
    });
  }
  function checkUpdate(manual) {
    if (manual) setUpdMsg(tr('updChecking'));
    var list = [_U2], idx = 0;
    function next() {
      if (idx >= list.length) { if (manual) setUpdMsg(tr('updFail')); return Promise.resolve(); }
      return tryFetchOta(list[idx++], manual).catch(function () { return next(); });
    }
    return next();
  }
  function resetUpdate() {
    try { localStorage.removeItem('elhana.ota'); localStorage.removeItem('elhana.otaTry'); localStorage.removeItem('elhana.otabase'); } catch (e) {}
    setUpdMsg(tr('updResetDone')); setTimeout(function () { location.reload(); }, 1200);
  }

  /* ---------- اختبار السرعة في الإعدادات (مع زر إنهاء الاختبار) ---------- */
  var st = { running: false, ping: '—', down: '—', up: '—', msg: '', xhr: null, tok: 0 };
  function stSet(id, key, val) { st[key] = val; var e = $(id); if (e) e.textContent = val; }
  function stopSpeedTest() {
    st.tok++;
    if (st.xhr) { try { st.xhr.abort(); } catch (e) {} st.xhr = null; }
    if (st.running) {
      st.running = false;
      st.msg = tr('stStopped');
      if (curScreen() === 'settings' && setSec === 'speedtest') {
        renderSettings('speedtest');
        var b = $('btnSpeed'); if (b) b.focus();
      }
    }
  }
  function stPing(tok) {
    return new Promise(function (resolve, reject) {
      var best = 1e9, n = 0;
      (function one() {
        if (tok !== st.tok) { reject(new Error('abort')); return; }
        var x = new XMLHttpRequest(), t0 = Date.now();
        st.xhr = x;
        x.open('GET', 'https://speed.cloudflare.com/__down?bytes=0&nocache=' + t0 + '_' + Math.random(), true);
        x.timeout = 8000;
        x.onload = function () {
          if (tok !== st.tok) return;
          var d = Math.max(1, Date.now() - t0);
          best = Math.min(best, d);
          stSet('stPing', 'ping', best + ' ms');
          if (++n < 3) one(); else resolve(best);
        };
        x.onerror = x.ontimeout = function () {
          if (tok !== st.tok) return;
          if (best < 1e9) resolve(best); else reject(new Error('ping'));
        };
        x.send();
      })();
    });
  }
  function stDown(tok) {
    return new Promise(function (resolve, reject) {
      if (tok !== st.tok) { reject(new Error('abort')); return; }
      var x = new XMLHttpRequest(), t0 = Date.now(), size = 25000000, lastLoaded = 0, lastTime = t0, smooth = null, finished = false;
      st.xhr = x;
      function finish(ok) {
        if (finished || tok !== st.tok) return;
        finished = true;
        if (ok && smooth != null) resolve(smooth);
        else reject(new Error('down'));
      }
      x.open('GET', 'https://speed.cloudflare.com/__down?bytes=' + size + '&nocache=' + t0 + '_' + Math.random(), true);
      x.responseType = 'arraybuffer';
      x.timeout = 15000;
      x.onprogress = function (e) {
        if (tok !== st.tok) { try { x.abort(); } catch (er) {} return; }
        var now = Date.now(), dt = (now - lastTime) / 1000;
        if (dt >= 0.25 && e.loaded > lastLoaded) {
          var inst = ((e.loaded - lastLoaded) * 8 / 1e6) / dt;
          smooth = smooth == null ? inst : (smooth * 0.55 + inst * 0.45);
          stSet('stDown', 'down', smooth.toFixed(1) + ' Mbps');
          sp.down = smooth;
          lastLoaded = e.loaded;
          lastTime = now;
        }
        if (now - t0 > 8000 && smooth != null) {
          try { x.abort(); } catch (er) {}
          finish(true);
        }
      };
      x.onload = function () {
        var totalDt = (Date.now() - t0) / 1000;
        var bytes = x.response ? x.response.byteLength : lastLoaded;
        if (totalDt > 0.1 && bytes > 0) smooth = (bytes * 8 / 1e6) / totalDt;
        finish(smooth != null);
      };
      x.onerror = x.ontimeout = function () { finish(smooth != null); };
      x.send();
    });
  }
  function stUp(tok) {
    return new Promise(function (resolve, reject) {
      if (tok !== st.tok) { reject(new Error('abort')); return; }
      var x = new XMLHttpRequest(), size = 4 * 1024 * 1024, buf = new Uint8Array(size);
      for (var i = 0; i < size; i += 4096) buf[i] = (i & 255);
      st.xhr = x;
      var t0 = Date.now(), lastLoaded = 0, lastTime = t0, smooth = null, finished = false;
      function finish(ok) {
        if (finished || tok !== st.tok) return;
        finished = true;
        if (ok && smooth != null) resolve(smooth);
        else reject(new Error('up'));
      }
      x.open('POST', 'https://speed.cloudflare.com/__up?nocache=' + t0 + '_' + Math.random(), true);
      x.timeout = 15000;
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      if (x.upload) {
        x.upload.onprogress = function (e) {
          if (tok !== st.tok) { try { x.abort(); } catch (er) {} return; }
          var now = Date.now(), dt = (now - lastTime) / 1000;
          if (dt >= 0.25 && e.loaded > lastLoaded) {
            var inst = ((e.loaded - lastLoaded) * 8 / 1e6) / dt;
            smooth = smooth == null ? inst : (smooth * 0.55 + inst * 0.45);
            stSet('stUp', 'up', smooth.toFixed(1) + ' Mbps');
            sp.up = smooth;
            lastLoaded = e.loaded;
            lastTime = now;
          }
        };
      }
      x.onload = function () {
        var totalDt = (Date.now() - t0) / 1000;
        if (x.status >= 400) { finish(false); return; }
        if (totalDt > 0.05) smooth = (size * 8 / 1e6) / totalDt;
        finish(smooth != null);
      };
      x.onerror = x.ontimeout = function () { finish(false); };
      x.send(buf);
    });
  }
  function runSpeedTest() {
    if (st.running) return;
    var tok = ++st.tok;
    st.running = true;
    st.ping = '—'; st.down = '—'; st.up = '—';
    st.msg = tr('stRunning');
    renderSettings('speedtest');
    var b = $('btnSpeedStop') || $('btnSpeed'); if (b) b.focus();
    stPing(tok).then(function (ms) {
      if (tok !== st.tok) return;
      stSet('stPing', 'ping', ms + ' ms');
      return stDown(tok);
    }).then(function (mb) {
      if (tok !== st.tok) return;
      stSet('stDown', 'down', mb.toFixed(1) + ' Mbps');
      return stUp(tok);
    }).then(function (mb) {
      if (tok !== st.tok) return;
      stSet('stUp', 'up', mb.toFixed(1) + ' Mbps');
      st.msg = tr('stDone');
    }).catch(function () {
      if (tok === st.tok) st.msg = tr('stFail');
    }).then(function () {
      if (tok !== st.tok) return;
      st.running = false; st.xhr = null;
      if (curScreen() === 'settings' && setSec === 'speedtest') {
        renderSettings('speedtest');
        var b2 = $('btnSpeed'); if (b2) b2.focus();
      }
    });
  }

  /* ---------- شريط السرعة العلوي (آمن على الباقة) ---------- */
  var sp = { b: 0, t: 0, down: null, up: null, probing: false, upT: 0 };
  function updSpeed() {
    var d = nowDate();
    $('tbClock').textContent = fmtClockDate(d);
    if (curScreen() === 'home') updHomeWidget();
    if (!sbOn()) return;
    var v = $('video'), txt = '—';
    if (playerOpen() && !v.paused && !v.ended) {
      var b = (v.webkitVideoDecodedByteCount || 0) + (v.webkitAudioDecodedByteCount || 0), now = Date.now();
      if (b > 0 && sp.t && b >= sp.b) sp.down = (b - sp.b) * 8 / 1e6 / ((now - sp.t) / 1000);
      else if (b === 0 && navigator.connection && navigator.connection.downlink) sp.down = navigator.connection.downlink;
      sp.b = b; sp.t = now;
      if (sp.down != null) txt = sp.down.toFixed(1) + ' Mbps';
    } else { sp.t = 0; sp.b = 0; }
    $('spDown').innerHTML = '&#9660; ' + txt;
    $('spUp').innerHTML = '&#9650; ' + (sp.up != null ? sp.up.toFixed(1) + ' Mbps' : '—');
    
  }
  function probeUp() {
    sp.probing = true; sp.upT = Date.now();
    try {
      var size = 262144, buf = new Uint8Array(size), x = new XMLHttpRequest(), t0 = Date.now();
      x.open('POST', cfg.host + '/', true); x.timeout = 15000;
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onload = function () { var dt = (Date.now() - t0) / 1000; if (dt > 0.02) sp.up = size * 8 / 1e6 / dt; };
      x.onloadend = function () { sp.probing = false; };
      x.send(buf);
    } catch (e) { sp.probing = false; }
  }

  /* ---------- التنقل بالريموت ---------- */
  function focusables() {
    var root;
    if (updDlgOpen()) root = $('upddlg');
    else if (termsOpen()) root = $('termsdlg');
    else if (phoneOpen()) root = $('phonedlg');
    else if (bgModalOpen()) root = $('bgdlg');
    else if (exitOpen()) root = $('exitdlg');
    else if (vipOv()) root = $('vipov');
    else if (menu.open) root = menu.el;
    else if (playerOpen()) root = $('osd');
    else root = $(curScreen() || 'home');
    var all = root.querySelectorAll('.f'), out = [];
    for (var i = 0; i < all.length; i++) if (all[i].offsetWidth > 0) out.push(all[i]);
    return out;
  }
  function fastMove(cur, dir) {
    var vert = dir === 'up' || dir === 'down';
    if (cur.classList.contains('cat')) {
      if (vert) return dir === 'up' ? cur.previousElementSibling : cur.nextElementSibling;
      var onRight = $('cats').getBoundingClientRect().left > $('grid').getBoundingClientRect().left;
      return dir === (onRight ? 'left' : 'right') ? $('grid').querySelector('.f') : null;
    }
    var g = cur.parentNode;
    if (!g || g.id !== 'grid') return null;
    var k = g.children, i = Array.prototype.indexOf.call(k, cur), cols = 0, t = null;
    while (cols < k.length && k[cols].offsetTop === k[0].offsetTop) cols++;
    if (vert) {
      t = k[dir === 'up' ? i - cols : i + cols];
      if (!t && dir === 'down' && k[k.length - 1].offsetTop > cur.offsetTop) t = k[k.length - 1];
    } else {
      [k[i - 1], k[i + 1]].forEach(function (n) {
        if (n && n.offsetTop === cur.offsetTop && (dir === 'left' ? n.offsetLeft < cur.offsetLeft : n.offsetLeft > cur.offsetLeft)) t = n;
      });
    }
    if (t && t.classList.contains('more')) { var at = k.length - 1; renderMore(); return k[dir === 'down' ? Math.min(i + cols, k.length - 1) : at]; }
    if (t && Array.prototype.indexOf.call(k, t) >= k.length - cols * 2 && g.querySelector('.more')) renderMore();
    if (!t && !vert && $('cats').querySelector('.cat')) {
      var catsRight = $('cats').getBoundingClientRect().left > g.getBoundingClientRect().left;
      if (dir === (catsRight ? 'right' : 'left')) return $('cats').querySelector('.cat.on') || $('cats').querySelector('.cat');
      return cur;
    }
    return t || null;
  }
  function move(dir) {
    var cur = document.activeElement;
    if (cur && cur.classList && cur.classList.contains('f') && curScreen() === 'main' && !menu.open && !playerOpen() && !exitOpen()) {
      var n = fastMove(cur, dir);
      if (n) { n.focus(); n.scrollIntoView({ block: 'nearest' }); tick(); return; }
    }
    var list = focusables();
    if (!cur || !cur.classList || !cur.classList.contains('f') || list.indexOf(cur) < 0) { if (list[0]) { list[0].focus(); tick(); } return; }
    var r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bs = 1e9;
    for (var i = 0; i < list.length; i++) {
      var el = list[i]; if (el === cur) continue;
      var b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, dx = x - cx, dy = y - cy, main, cross;
      if (dir === 'left') { if (dx >= -2) continue; main = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { if (dx <= 2) continue; main = dx; cross = Math.abs(dy); }
      else if (dir === 'up') { if (dy >= -2) continue; main = -dy; cross = Math.abs(dx); }
      else { if (dy <= 2) continue; main = dy; cross = Math.abs(dx); }
      var sc = main + cross * 2.5;
      if (sc < bs) { bs = sc; best = el; }
    }
    if (best) { best.focus(); if (best.scrollIntoView) best.scrollIntoView({ block: 'nearest' }); tick(); }
  }

  /* ---------- سياسة الخصوصية والشروط + نافذة الخلفية + نافذة الخروج السريعة ---------- */
  function termsOpen() { return !$('termsdlg').classList.contains('hidden'); }
  function showTerms() {
    $('termsdlg').classList.remove('hidden');
    $('btnTermsAccept').focus();
  }
  function acceptTerms() {
    store(K.terms, true);
    $('termsdlg').classList.add('hidden');
    bootAccountFlow();
  }
  /* ---------- نافذة إشعار التحديث (تشتغل بالريموت) ---------- */
  var updAct = null;
  function updDlgOpen() { var d = $('upddlg'); return !!d && !d.classList.contains('hidden'); }
  function closeUpdDlg() { var d = $('upddlg'); if (d) d.classList.add('hidden'); updAct = null; }
  function showUpdDlg(title, body, okLabel, okFn, laterLabel) {
    if (updDlgOpen() || termsOpen()) return false;
    var d = $('upddlg'), bs = 'style="width:auto;min-width:240px;padding-left:34px;padding-right:34px"';
    if (!d) { d = document.createElement('div'); d.id = 'upddlg'; d.className = 'modal hidden'; document.body.appendChild(d); }
    d.innerHTML = '<div class="modal-box"><div class="modal-t">' + esc(title) + '</div>' +
      '<div dir="auto" style="font-size:32px;line-height:1.7;margin-bottom:40px;white-space:pre-line;opacity:.92">' + esc(body) + '</div>' +
      '<div class="modal-b">' + (laterLabel ? '<button class="f btn small" id="btnUpdLater" ' + bs + '>' + esc(laterLabel) + '</button>' : '') +
      '<button class="f btn" id="btnUpdNow" ' + bs + '>' + esc(okLabel) + '</button></div></div>';
    updAct = okFn || null;
    d.classList.remove('hidden');
    $('btnUpdNow').focus();
    return true;
  }
  function updDlgAct(id) { var fn = id === 'btnUpdNow' ? updAct : null; closeUpdDlg(); if (fn) fn(); }
  function notifyUpdReady(ver) {
    if (!playerOpen() && showUpdDlg(tr('updReadyTitle'), tr('updReadyBody').replace('{v}', ver), tr('updNowBtn'), function () { location.reload(); }, tr('updLaterBtn'))) return;
    toast(tr('updReady'), 8000);
  }
  var wasTerms = false;
  function whatsNew() {
    var cv = (window.EH_VER && cmpVer(window.EH_VER, APP_VER) > 0) ? window.EH_VER : APP_VER, last = store('elhana.lastver');
    if (last === cv) return;
    if (!last && !wasTerms) { store('elhana.lastver', cv); return; }       // تثبيت جديد: مفيش إشعار
    if (playerOpen() || termsOpen() || updDlgOpen()) return;             // نحاول تاني في التشغيل الجاي
    if (showUpdDlg(tr('updDoneTitle'), tr('updDoneBody').replace('{v}', cv) + '\n\n' + LOG[0][LANG === 'ar' ? 1 : 2], tr('ok'), null, null)) store('elhana.lastver', cv);
  }
  var exitFocus = null;
  function exitOpen() { return !$('exitdlg').classList.contains('hidden'); }
  function showExit() {
    if (exitOpen()) return;
    exitFocus = document.activeElement;
    var d = $('exitdlg');
    d.classList.remove('closing');
    d.classList.add('show');
    d.classList.remove('hidden');
    $('btnExitNo').focus();
  }
  function hideExit() {
    var d = $('exitdlg');
    d.classList.add('hidden');
    d.classList.remove('show');
    d.classList.remove('closing');
    if (exitFocus && exitFocus.focus) exitFocus.focus();
  }
  var exiting = false, homeBridge = null;
  function exitApp() {
    exiting = true;
    try { if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; } } catch (e) {}
    // LG: open the TV home (apps bar), then close the app
    try {
      if (window.PalmServiceBridge) {
        homeBridge = new PalmServiceBridge(); homeBridge.onservicecallback = function () {};
        homeBridge.call('luna://com.webos.applicationManager/launch', '{"id":"com.webos.app.home"}');
      }
    } catch (e) {}
    setTimeout(function () { try { window.close(); } catch (e) {} }, 600);
  }


  /* ---------- إضافة حساب من الموبايل بالـ QR (مشفر من الطرف للطرف) ---------- */
  var PHONE_PAGE = 'https://alifathy2.github.io/elhana/add.html';   // the static page that the phone opens
  var RELAY = 'https://ntfy.sh/';                                      // public relay; it only ever sees encrypted text
  var ph = { es: null, timer: null, topic: '', key: null, busy: false, since: '' };
  function phoneOpen() { return !$('phonedlg').classList.contains('hidden'); }
  function b64u(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function rnd(n) { var u = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(u); return u; }
  function hex(u8) { var s = ''; for (var i = 0; i < u8.length; i++) s += (u8[i] < 16 ? '0' : '') + u8[i].toString(16); return s; }
  function setPhoneStatus(t, bad) { var e = $('phoneStatus'); e.textContent = t; e.className = 'phone-status' + (bad ? ' bad' : ''); }
  function drawQr(text) {
    var cv = $('qrCanvas'), qr = null, tn;
    for (tn = 3; tn <= 14 && !qr; tn++) { try { var q = new window.EH_QR.QRCode(tn, window.EH_QR.ECL.M); q.addData(text); q.make(); qr = q; } catch (e) { qr = null; } }
    if (!qr) return false;
    var n = qr.getModuleCount(), quiet = 2, cell = Math.floor(cv.width / (n + quiet * 2)), off = Math.floor((cv.width - cell * n) / 2), c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var k2 = 0; k2 < n; k2++) if (qr.isDark(r, k2)) c.fillRect(off + k2 * cell, off + r * cell, cell, cell);
    return true;
  }
  function phoneDecrypt(b64) {
    var raw = atob(b64.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(raw.length), i;
    for (i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
    var iv = u.slice(0, 12), ct = u.slice(12), subtle = window.crypto.subtle;
    return subtle.importKey('raw', ph.key, { name: 'AES-GCM' }, false, ['decrypt']).then(function (k) {
      return subtle.decrypt({ name: 'AES-GCM', iv: iv }, k, ct);
    }).then(function (buf) {
      var v = new Uint8Array(buf), s = ''; for (var j = 0; j < v.length; j++) s += String.fromCharCode(v[j]);
      return JSON.parse(decodeURIComponent(escape(s)));
    });
  }
  function phoneGotMessage(data) {
    var obj; try { obj = JSON.parse(data); } catch (e) { return; }
    if (!obj || obj.event !== 'message' || !obj.message || ph.busy) return;
    ph.busy = true;
    phoneDecrypt(String(obj.message)).then(function (p) {
      if (!p || typeof p !== 'object' || (p.t !== 'm3u' && p.t !== 'xtream')) throw new Error('x');
      var acct, cleanName = String(p.name || '').trim().slice(0, 60);
      if (p.t === 'm3u') {
        var u = String(p.url || '').trim(); if (!u) throw new Error('x');
        if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
        if (!safeUrl(u, false)) throw new Error('x');
        acct = { type: 'm3u', name: cleanName || shortUrl(u), url: u };
      } else {
        var s = parseServer(p.host), user = String(p.user || '').trim(), pass = String(p.pass || '').trim();
        if (s && s.user && !user) user = s.user; if (s && s.pass && !pass) pass = s.pass;
        if (!s || !safeUrl(s.host, false) || !user || !pass) throw new Error('x');
        acct = { type: 'xtream', name: cleanName || shortUrl(s.host), host: s.host, user: user, pass: pass };
      }
      setPhoneStatus(tr('phoneGot'));
      closePhone(true);
      attempt(acct, true);
    }).catch(function () { ph.busy = false; });
  }
  function phoneSubscribe() {
    var url = RELAY + ph.topic + '/sse';
    if (window.EventSource) {
      try {
        ph.es = new EventSource(url);
        ph.es.onmessage = function (ev) { phoneGotMessage(ev.data); };
        ph.es.onerror = function () { if (ph.es && ph.es.readyState === 2) setPhoneStatus(tr('phoneErr'), true); };
        return;
      } catch (e) { ph.es = null; }
    }
    ph.timer = setInterval(function () {      // fallback: poll every 3 s
      var x = new XMLHttpRequest();
      x.open('GET', RELAY + ph.topic + '/json?poll=1&since=' + (ph.since || '10m'), true); x.timeout = 8000;
      x.onload = function () {
        if (x.status !== 200) return;
        x.responseText.split('\n').forEach(function (ln) { if (ln.trim()) { try { var o = JSON.parse(ln); ph.since = o.id || ph.since; } catch (e) {} phoneGotMessage(ln); } });
      };
      x.send();
    }, 3000);
  }
  function showPhoneAdd() {
    $('phonedlg').classList.remove('hidden'); $('btnPhoneClose').focus();
    var ok = window.crypto && window.crypto.subtle && window.EH_QR && window.crypto.getRandomValues;
    if (!ok) { $('qrCanvas').style.display = 'none'; $('phoneUrl').textContent = ''; setPhoneStatus(tr('phoneNoCrypto'), true); return; }
    $('qrCanvas').style.display = '';
    ph.topic = 'eh' + hex(rnd(12)); ph.key = rnd(16); ph.busy = false; ph.since = '';
    var link = PHONE_PAGE + '?t=' + ph.topic + '#' + b64u(ph.key);
    if (!drawQr(link)) { setPhoneStatus(tr('phoneErr'), true); return; }
    $('phoneUrl').textContent = '';
    setPhoneStatus(tr('phoneWaiting'));
    phoneSubscribe();
  }
  function closePhone(keepFocus) {
    if (ph.es) { try { ph.es.close(); } catch (e) {} ph.es = null; }
    if (ph.timer) { clearInterval(ph.timer); ph.timer = null; }
    ph.key = null; ph.topic = '';
    $('phonedlg').classList.add('hidden');
    if (!keepFocus && curScreen() === 'login' && $('btnPhoneAdd')) $('btnPhoneAdd').focus();
  }

  /* ---------- ترحيب ---------- */
  var splashDone = false;
  function hideSplash() {
    if (splashDone) return; splashDone = true;
    var s = $('splash'); s.classList.add('out');
    setTimeout(function () { s.style.display = 'none'; }, 300);
  }

  /* ---------- الرجوع ---------- */
  var lastBack = 0;
  function goBack() {
    lastBack = Date.now();
    if (!splashDone) { hideSplash(); return; }
    if (updDlgOpen()) { closeUpdDlg(); return; }
    if (vipOv()) { vipClose(); return; }
    if (vipBack && curScreen() === 'detail') { vipBack = false; showHome(); return; }
    if (termsOpen()) return;
    if (phoneOpen()) { closePhone(); return; }
    if (bgModalOpen()) { closeBgModal(); return; }
    if (exitOpen()) { hideExit(); return; }
    if (menu.open) { closeMenu(false); return; }
    if (playerOpen()) { if (pbFocused()) hideOsd(); else closePlayer(); return; }
    var s = curScreen();
    if (s === 'detail') { closeDetail(); return; }
    if (s === 'settings' || s === 'main') { showHome(); return; }
    if (s === 'accounts') { if (cfg) showHome(); else showExit(); return; }
    if (s === 'login') {
      var ae = document.activeElement;
      if (ae && ae.tagName === 'INPUT') { $('btnLogin').focus(); return; }
      if (accounts().length) showAccounts(); else showExit();
      return;
    }
    showExit();
  }
  applyUi();
  try { history.pushState({ s: 1 }, ''); } catch (e) {}
  window.addEventListener('popstate', function () {
    if (exiting) return;
    try { history.pushState({ s: 1 }, ''); } catch (e) {}
    if (Date.now() - lastBack > 600) goBack();
  });

  function yellowKey() {
    var s = curScreen();
    if (s === 'detail') { toggleFav(det.ty, det.s); updDetButtons(); return; }
    var a = document.activeElement;
    var va = s === 'home' && a && a.getAttribute && a.getAttribute('data-vip');
    if (va === 'recent' || va === 'movie') {
      var r = va === 'movie' ? { ty: 'movies', s: vs().movies[+a.getAttribute('data-n')] } : vipRecent()[+a.getAttribute('data-n')];
      toggleFav(r.ty, r.s); vipPaint(); return;
    }
    if (s === 'main' && a && a.hasAttribute && a.hasAttribute('data-i') && a.classList.contains('item')) {
      var ty = itType(), it = state.list[+a.getAttribute('data-i')];
      if (it) { toggleFav(ty, it); updHearts(); }
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (!splashDone) { e.preventDefault(); hideSplash(); return; }
    if (updDlgOpen()) {
      var ud = $('upddlg');
      if (!ud.contains(document.activeElement)) { var ub = ud.querySelector('.f'); if (ub) ub.focus(); }
      if ((k === 461 || k === 10009) || k === 27) { e.preventDefault(); closeUpdDlg(); }
      else if (k === 37) { e.preventDefault(); move('left'); }
      else if (k === 39) { e.preventDefault(); move('right'); }
      else if (k === 38 || k === 40) e.preventDefault();
      return;
    }
    if (termsOpen()) { if (k === 37) { e.preventDefault(); move('left'); } else if (k === 39) { e.preventDefault(); move('right'); } else if (k === 38) { e.preventDefault(); $('termsBody').scrollTop -= 80; } else if (k === 40) { e.preventDefault(); $('termsBody').scrollTop += 80; } return; }
    if (phoneOpen()) { if ((k === 461 || k === 10009) || k === 27) { e.preventDefault(); closePhone(); } else if (k === 37 || k === 38 || k === 39 || k === 40) e.preventDefault(); return; }
    if (bgModalOpen()) { if ((k === 461 || k === 10009) || k === 27) { e.preventDefault(); closeBgModal(); } else if (k === 37) { e.preventDefault(); move('left'); } else if (k === 39) { e.preventDefault(); move('right'); } else if (k === 38) { e.preventDefault(); move('up'); } else if (k === 40) { e.preventDefault(); move('down'); } return; }
    if (exitOpen()) {
      if ((k === 461 || k === 10009) || k === 27) { e.preventDefault(); hideExit(); }
      else if (k === 37) { e.preventDefault(); move('left'); }
      else if (k === 39) { e.preventDefault(); move('right'); }
      return;
    }
    if ((k === 461 || k === 10009) || k === 27) { e.preventDefault(); goBack(); return; }
    if (k === 403) {
      e.preventDefault();
      if (!cfg || menu.open) return;
      if (!playerOpen()) { yellowKey(); return; }
      var ch = play.live && play.list && play.list[play.index];
      if (ch) { say(tr(toggleFav('live', ch) ? 'favAdd' : 'favRemove')); updHearts(); }
      return;
    }
    if (playerOpen()) { playerKey(k, e); return; }
    if (menu.open) {
      if (k === 38) { e.preventDefault(); move('up'); }
      else if (k === 40) { e.preventDefault(); move('down'); }
      else if (k === 37 || k === 39) e.preventDefault();
      return;
    }
    if (k === 405) { e.preventDefault(); if (cfg) yellowKey(); return; }
    if (k === 37) { e.preventDefault(); move('left'); }
    else if (k === 39) { e.preventDefault(); move('right'); }
    else if (k === 38) { e.preventDefault(); move('up'); }
    else if (k === 40) { e.preventDefault(); move('down'); }
    else if (k === 13 && document.activeElement && document.activeElement.id === 'search') doSearch();
  });

  /* ---------- EL HANA VIP home ---------- */
  var vipCat = null, vipLoc = null, vipBack = false;
  function vs() { return window.EHV || (window.EHV = { matches: [], radio: [], movies: [], at: 0 }); }
  function vipOv() { var o = $('vipov'); return !!o && !o.classList.contains('hidden'); }
  function vbtn(act, html, cls, i) { return '<button class="f ' + cls + '" data-vip="' + act + '"' + (i === undefined ? '' : ' data-n="' + i + '"') + '>' + html + '</button>'; }
  function vipRecent() { return store('elhana.recent') || []; }
  function vipPush(ty, s) {
    var l = vipRecent().filter(function (r) { return r.s.name !== s.name; }); l.unshift({ ty: ty, s: s }); store('elhana.recent', l.slice(0, 5));
  }
  function mTime(m) { if (m.state === 'pre') { var d = new Date(m.date); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); } return m.hs + ' - ' + m.as; }
  function mHtml(m) { return '<span class="vteam"><img src="' + esc(m.hl) + '">' + esc(m.h) + '</span><b>' + mTime(m) + (m.state === 'in' ? ' <i>LIVE</i>' : '') + '</b><span class="vteam"><img src="' + esc(m.al) + '">' + esc(m.a) + '</span><small>' + esc(m.lg) + '</small>'; }
  function vposter(r, act, i) { var s = r.s || r; return vbtn(act, (isFav(r.ty || 'movies', itId(r.ty || 'movies', s)) ? '<b>♥</b>' : '') + '<img src="' + esc(s.stream_icon || s.cover || s.logo || '') + '"><span>' + esc(s.name || '') + '</span>', 'vposter', i); }
  var IC = { live: 'M5 8a9 9 0 0 0 0 8M19 8a9 9 0 0 1 0 8M8 10a5 5 0 0 0 0 4M16 10a5 5 0 0 1 0 4M12 12h.01M12 14v7', movies: 'M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4', series: 'M3 7h18v13H3zM8 3l4 4 4-4M10 11l5 2.5-5 2.5z', matches: 'M12 3a9 9 0 1 0 .1 0M12 8l4 3-1.5 4.5h-5L8 11zM12 3v5M16 11l5-1M14.5 15.5l3 4M9.500 15.500l-3 4M8 11l-5-1', kids: 'M3 18h18M4 15L3 6l5 4 4-6 4 6 5-4-1 9z', radio: 'M3 9h18v11H3zM6 9l11-6M8 14.500a2 2 0 1 0 .1 0M14 13h4M14 16h4', fav: 'M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-3 4.500 4.500 0 0 1 8 3c0 6-8 11-8 11z', settings: 'M12 9a3 3 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', home: 'M3 11l9-8 9 8M6 9v11h12V9', search: 'M11 4a7 7 0 1 0 .1 0M16 16l5 5', acct: 'M12 4a4 4 0 1 0 .1 0M4 21c1-5 15-5 16 0', bg: 'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5', exit: 'M10 4H5v16h5M14 8l5 4-5 4M19 12H9' };
  function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + IC[n] + '"/></svg>'; }
  function txt(id) { var e = $(id); return e ? esc(e.textContent) : ''; }
  function vipPaint() {
    var box = $('vip'); if (!box) return;
    var side = curUi() === 'vip', v = vs(), ar = LANG === 'ar', p = v.prayer, m = v.matches[0], h;
    var t2 = function (a, e) { return ar ? a : e; };
    var old = Array.prototype.indexOf.call(box.querySelectorAll('.f'), document.activeElement);
    var logo = '<div class="pbrand"><img src="logo.png"><div>EL HANA<small>IPTV PLAYER</small></div></div>';
    var search = vbtn('search', ic('search') + '<span>' + t2('ابحث عن قناة أو فيلم أو مسلسل', 'Search') + '</span>', 'psearch');
    var acct = '<div class="pacct"><b id="proTime">' + txt('hwTime') + '</b> <i>HANA VIP</i> ' + txt('acctName') + '<small>' + txt('expiry') + '</small></div>';
    var pray = '<div class="ppray"><b>' + t2('مواقيت الصلاة', 'Prayer times') + '</b><div>';
    [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']].forEach(function (n) { pray += '<span>' + t2(n[1], n[0]) + '<b>' + (p ? p[n[0]] : '--:--') + '</b></span>'; });
    pray += '</div></div>';
    var hero = '<div class="pttl">' + (m && m.state === 'in' ? '<i>LIVE</i>' : '') + '<h2>' + (m ? esc(m.lg) : t2('ماتشات اليوم', "Today's matches")) + '</h2>' + vbtn('sport', t2('مشاهدة الآن', 'Watch now'), 'pwatch') + '</div><div class="pvs">' + (m ? '<img src="' + esc(m.al) + '"><b>' + (m.state === 'pre' ? 'VS' : m.as + ' - ' + m.hs) + '</b><img src="' + esc(m.hl) + '"><small>' + esc(m.h) + ' — ' + esc(m.a) + ' · ' + mTime(m) + '</small>' : '') + '</div>';
    var tiles = '<div class="vrow">';
    [['live', 'البث المباشر', 'LIVE TV'], ['movies', 'الأفلام', 'MOVIES'], ['series', 'المسلسلات', 'SERIES'], ['matches', 'المباريات اليوم', 'MATCHES'], ['kids', 'قنوات الأطفال', 'KIDS'], ['radio', 'الراديو', 'RADIO'], ['fav', 'المفضلة', 'FAVORITES']].forEach(function (t) { tiles += vbtn(t[0], ic(t[0]) + '<span>' + t2(t[1], t[2]) + '</span><small>' + t[2] + '</small>', 'vtile'); });
    var panels = '</div><div class="vrow ppanels"><div><h3>' + t2('شاهدنا مؤخراً', 'Recently watched') + '</h3>';
    vipRecent().slice(0, 4).forEach(function (r, n) { panels += vposter(r, 'recent', n); });
    panels += '</div><div><h3>' + t2('أبرز المباريات الحية', 'Top matches') + '</h3>';
    v.matches.slice(0, 3).forEach(function (x) { panels += vbtn('matches', '<img src="' + esc(x.hl) + '"><img src="' + esc(x.al) + '"><span>' + mTime(x) + '</span>', 'vposter pm'); });
    panels += '</div><div><h3>' + t2('أحدث الأفلام المضافة', 'Latest movies') + '</h3>';
    v.movies.slice(0, 4).forEach(function (x, n) { panels += vposter(x, 'movie', n); });
    panels += '</div></div>';
    var menuItem = function (n, label) { return vbtn(n, side ? ic(n) : label, (side ? 'pside' : 'pn') + (n === 'home' ? ' on' : '')); };
    if (side) {
      h = '<div class="psidebar">';
      ['home', 'search', 'live', 'movies', 'fav', 'matches', 'bg', 'acct', 'settings', 'exit'].forEach(function (n) { h += menuItem(n, ''); });
      h += '</div><div class="pmain"><div class="phead">' + logo + search + acct + '</div><div class="pbanner">' + hero + pray + '</div>' + tiles + panels + '</div>';
    } else {
      h = '<div class="pmain"><div class="phead">' + logo + pray + acct + '</div><div class="pnav">';
      [['home', 'الرئيسية', 'Home'], ['live', 'البث المباشر', 'Live TV'], ['movies', 'الأفلام', 'Movies'], ['series', 'المسلسلات', 'Series'], ['fav', 'المفضلة', 'Favorites'], ['matches', 'جدول المباريات', 'Fixtures'], ['settings', 'الإعدادات', 'Settings'], ['acct', 'تغيير الحساب', 'Account'], ['exit', 'خروج', 'Exit']].forEach(function (n) { h += menuItem(n[0], t2(n[1], n[2])); });
      h += search + '</div><div class="pbanner">' + hero + '</div>' + tiles + panels + '</div>';
    }
    box.innerHTML = h;
    vipFocus(old);
  }
  function vipFocus(i) {
    if (curScreen() !== 'home' || vipOv() || exitOpen()) return;
    var box = $('vip'), a = document.activeElement;
    if (i < 0 && a && a !== document.body && a.offsetWidth > 0) return;
    var el = i >= 0 ? box.querySelectorAll('.f')[i] : box.querySelector('.vtile');
    if (el) el.focus();
  }
  setInterval(function () { var e = $('proTime'); if (e) e.textContent = $('hwTime').textContent; }, 10000);
  function vipLoad() {
    var v = vs(); if (Date.now() - v.at < 300000) return; v.at = Date.now();
    var q = vipLoc ? 'timings?latitude=' + vipLoc[0] + '&longitude=' + vipLoc[1] + '&method=5' : 'timingsByCity?city=Cairo&country=Egypt&method=5';
    xhr('https://api.aladhan.com/v1/' + q, 15000).then(function (r) { v.prayer = r.data.timings; vipPaint(); }).catch(function () {});
    var all = [];
    ['egy.1', 'caf.champions', 'uefa.champions', 'eng.1', 'esp.1', 'ita.1', 'ksa.1', 'uefa.europa'].forEach(function (lg) {
      xhr('https://site.api.espn.com/apis/site/v2/sports/soccer/' + lg + '/scoreboard', 15000).then(function (r) {
        (r.events || []).forEach(function (e) {
          var c = e.competitions[0].competitors, H = c[0].homeAway === 'home' ? c[0] : c[1], A = H === c[0] ? c[1] : c[0];
          all.push({ date: e.date, state: e.status.type.state, h: H.team.displayName, a: A.team.displayName, hl: H.team.logo, al: A.team.logo, hs: H.score, as: A.score, lg: (r.leagues && r.leagues[0] && r.leagues[0].name) || lg });
        });
        all.sort(function (x, y) { return (y.state === 'in') - (x.state === 'in') || (x.date > y.date ? 1 : -1); });
        v.matches = all; vipPaint();
      }).catch(function () {});
    });
    if (cfg && cfg.type === 'xtream') api(ACT.movies.cats).then(function (c) {
      return api(ACT.movies.list, '&category_id=' + encodeURIComponent(c[0].category_id));
    }).then(function (l) { v.movies = l.slice().sort(function (a, b) { return b.added - a.added; }).slice(0, 5); vipPaint(); }).catch(function () {});
  }
  function vipRender() {
    if (curUi() !== 'vip' && curUi() !== 'pro') return;
    if (!$('vip')) { var d = document.createElement('div'); d.id = 'vip'; var hb = $('home').querySelector('.home-bottom'); hb.parentNode.insertBefore(d, hb); }
    vipPaint(); vipLoad();
  }
  var radioEl = null;
  function radioStop() { if (radioEl) radioEl.pause(); }
  $('video').addEventListener('play', radioStop);
  function vipList(kind) {
    var o = $('vipov');
    if (!o) { o = document.createElement('div'); o.id = 'vipov'; document.body.appendChild(o); }
    o.className = '';
    var v = vs(), h = '<div class="vbox">' + vbtn('close', 'رجوع', 'vline');
    if (kind === 'radio') { h += vbtn('stop', 'إيقاف الراديو', 'vline') + vbtn('autostop', 'الإيقاف عند الرجوع: ' + (radioAuto() ? 'مفعّل ✓' : 'متوقف'), 'vline'); v.radio.forEach(function (r, n) { h += vbtn('station', esc(r.name), 'vline', n); }); if (!v.radio.length) h += '<p>جاري التحميل…</p>'; }
    else { v.matches.forEach(function (m) { h += vbtn('noop', mHtml(m), 'vline vmatch'); }); if (!v.matches.length) h += '<p>لا توجد ماتشات متاحة الآن</p>'; }
    o.innerHTML = h + '</div>'; o.querySelector('.f').focus();
  }
  function radioAuto() { return store('elhana.radiostop') !== false; }
  function vipClose() { if (radioAuto()) radioStop(); $('vipov').className = 'hidden'; var f = $('vip').querySelector('.vtile'); if (f) f.focus(); }
  function vipAct(t) {
    var a = t.getAttribute('data-vip'), n = +t.getAttribute('data-n'), v = vs();
    var tile = function (c) { $('home').querySelector('.tiles .t-' + c).click(); };
    if (a === 'live' || a === 'movies' || a === 'series' || a === 'fav') tile(a);
    else if (a === 'kids') { vipCat = /kid|child|cartoon|اطفال|أطفال|كرتون/i; tile('live'); }
    else if (a === 'matches') vipList('matches');
    else if (a === 'sport') { vipCat = /sport|bein|ssc|رياض/i; tile('live'); }
    else if (a === 'settings') $('btnSettings').click();
    else if (a === 'home') vipFocus(-1);
    else if (a === 'bg' || a === 'acct') $('home').querySelectorAll('.home-bottom .btn')[a === 'bg' ? 1 : 2].click();
    else if (a === 'search') { tile('live'); setTimeout(function () { $('search').focus(); }, 900); }
    else if (a === 'exit') $('btnHomeExit').click();
    else if (a === 'close') vipClose();
    else if (a === 'stop') radioStop();
    else if (a === 'autostop') { store('elhana.radiostop', !radioAuto()); t.textContent = 'الإيقاف عند الرجوع: ' + (radioAuto() ? 'مفعّل ✓' : 'متوقف'); }
    else if (a === 'station') { if (!radioEl) radioEl = new Audio(); radioEl.src = v.radio[n].url_resolved; radioEl.play(); }
    else if (a === 'radio') {
      vipList('radio');
      if (!v.radio.length) xhr('https://de1.api.radio-browser.info/json/stations/bycountry/egypt?hidebroken=true&order=clickcount&reverse=true&limit=30', 15000).then(function (r) { v.radio = r; if (vipOv()) vipList('radio'); }).catch(function () {});
    } else if (a === 'movie') { vipBack = true; openDetail('movies', v.movies[n], n); }
    else if (a === 'recent') {
      var r = vipRecent()[n];
      if (r.ty === 'live') startPlay(liveUrlFor(r.s), r.s.name, true, [r.s], 0);
      else { vipBack = true; openDetail(r.ty, r.s, 0); }
    }
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('heart')) {
      var par = t.parentNode, idx = par && par.getAttribute && par.getAttribute('data-i');
      if (idx !== null && idx !== undefined) { var it = state.list[+idx]; if (it) { toggleFav(itType(), it); updHearts(); } }
      return;
    }
    while (t && t !== document && !(t.classList && t.classList.contains('f'))) t = t.parentNode;
    if (!t || t === document) return;
    if (t.hasAttribute('data-vip')) { vipAct(t); return; }
    var c = t.classList;
    if (c.contains('pb')) pbAction(t.getAttribute('data-act'), t);
    else if (c.contains('pm')) { var mi = menu.items[+t.getAttribute('data-i')]; closeMenu(false); if (mi && mi.run) mi.run(); }
    else if (c.contains('cat')) { $('search').value = ''; openCat(t.getAttribute('data-id'), true); }
    else if (t.id === 'btnHome') showHome();
    else if (c.contains('tab')) setType(t.getAttribute('data-type'), false);
    else if (c.contains('tile')) enterSection(t.getAttribute('data-type'));
    else if (c.contains('more')) renderMore();
    else if (c.contains('item') && t.hasAttribute('data-i')) onItem(+t.getAttribute('data-i'));
    else if (c.contains('eprow')) playEpisode(+t.getAttribute('data-ep'));
    else if (c.contains('sec')) { renderSettings(t.getAttribute('data-sec')); var sf = $('setSecs').querySelector('.sec.on'); if (sf) sf.focus(); }
    else if (t.hasAttribute('data-ltype')) setLoginType(t.getAttribute('data-ltype'));
    else if (t.hasAttribute('data-set')) applySetting(t.getAttribute('data-set'), t.getAttribute('data-val'));
    else if (t.hasAttribute('data-a')) { var a = accounts()[+t.getAttribute('data-a')]; if (a) attempt(a, true); }
    else if (t.hasAttribute('data-del')) {
      var arr = accounts(), di = +t.getAttribute('data-del'), gone = arr[di];
      arr.splice(di, 1); store(K.acc, arr);
      if (gone && cfg && acctKey(gone) === acctKey(cfg)) { cfg = null; info = null; m3u = null; favs = []; store(K.cur, -1); }
      renderAccounts();
      var nf = $('accList').querySelector('.f') || $('btnAddAcc'); nf.focus();
    }
    else if (t.id === 'btnLogin') doLogin();
    else if (t.id === 'btnAddAcc') showForm();
    else if (t.id === 'btnBackLogin' || t.id === 'btnBackAcc' || t.id === 'btnBackSet' || t.id === 'btnBackDet') goBack();
    else if (t.id === 'btnPlay') detPlay();
    else if (t.id === 'btnFav') { toggleFav(det.ty, det.s); updDetButtons(); }
    else if (t.id === 'btnSeason') openSeasonMenu();
    else if (t.id === 'btnSpeed') runSpeedTest();
    else if (t.id === 'btnSpeedStop') stopSpeedTest();
    else if (t.id === 'btnHomeExit') showExit();
    else if (t.id === 'btnHomeRefresh') refreshHome();
    else if (t.id === 'btnHomeBg' || t.id === 'btnSetBgPick') openBgModal();
    else if (t.id === 'btnBgLocalFile') pickHomeBg();
    else if (t.id === 'btnBgApplyUrl') applyBgUrl();
    else if (t.id === 'btnBgResetModal' || t.id === 'btnSetBgReset') resetHomeBg();
    else if (t.id === 'btnBgClose') closeBgModal();
    else if (t.id === 'btnPhoneAdd') showPhoneAdd();
    else if (t.id === 'btnPhoneClose') closePhone();
    else if (t.id === 'btnTimeSync') syncTime(true);
    else if (t.id === 'btnTimeReset') resetTimeOffset();
    else if (t.id === 'btnUpdNow' || t.id === 'btnUpdLater') updDlgAct(t.id);
    else if (t.id === 'btnTermsAccept') acceptTerms();
    else if (t.id === 'btnTermsDecline') exitApp();
    else if (t.hasAttribute('data-theme')) { var tid = t.getAttribute('data-theme'); try { localStorage.removeItem(K.bg); } catch (er) {} applyTheme(tid); renderSettings('themes'); var tb = $('setPanel').querySelector('[data-theme="' + tid + '"]'); if (tb) tb.focus(); }
    else if (t.id === 'btnClearAllData') { toast(tr('clearDone'), 2000); try { localStorage.clear(); } catch (e) {} setTimeout(function () { location.reload(); }, 1000); }
    else if (t.id === 'btnUpdCheck') checkUpdate(true);
    else if (t.id === 'btnUpdReset') resetUpdate();
    else if (t.id === 'btnSettings') showSettings();
    else if (t.id === 'btnLogout2') showAccounts();
    else if (t.id === 'btnCats') { toggleCats(); var g = $('grid').querySelector('.f'); if (g && $('main').classList.contains('nocats')) g.focus(); }
    else if (t.id === 'btnExitYes') exitApp();
    else if (t.id === 'btnExitNo') hideExit();
    else if (c.contains('langbtn')) { LANG = LANG === 'ar' ? 'en' : 'ar'; store(K.lang, LANG); applyLang(); }
  });

  /* Magic Remote: المؤشر يحدد العنصر تحته */
  document.addEventListener('mouseover', function (e) {
    var x = e.target;
    while (x && x !== document && !(x.classList && x.classList.contains('f'))) x = x.parentNode;
    if (x && x !== document && x.tagName !== 'INPUT' && document.activeElement !== x) x.focus();
  });
  window.addEventListener('offline', function () { toast(tr('offline'), 6000); });
  window.addEventListener('online', function () { toast(tr('online'), 4000); });

  /* ---------- بدء ---------- */
  function bootAccountFlow() {
    var old = store('aliiptv.cfg');
    if (old && old.host && !accounts().length) { store(K.acc, [{ type: 'xtream', name: tr('myacct'), host: old.host, user: old.user, pass: old.pass }]); store(K.cur, 0); }
    var a = accounts(), cur = store(K.cur);
    if (typeof cur === 'number' && cur >= 0 && a[cur]) attempt(a[cur], false, function () { showAccounts(); });
    else if (a.length) showAccounts();
    else showForm();
  }
  try {
    if (window.tizen && tizen.tvinputdevice) {
      ['MediaPlay','MediaPause','MediaPlayPause','MediaStop','MediaFastForward','MediaRewind','ColorF0Red','ColorF1Green','ColorF2Yellow','ColorF3Blue','ChannelUp','ChannelDown'].forEach(function (n) { try { tizen.tvinputdevice.registerKey(n); } catch (e) {} });
    }
  } catch (e) {}
  initVideo(); toggleCats(store(K.cats) === true); applyLang(); applyTheme(); applySpeedbar(); applySbSize(); setLoginType('xtream');
  setInterval(updSpeed, 1000); updSpeed();
  wasTerms = !!store(K.terms);
  setTimeout(function () {
    hideSplash();
    if (!store(K.terms)) showTerms();
  }, 1500);
  setTimeout(whatsNew, 4500);
  setTimeout(function () { syncTime(false); initWeather(); }, 2000);
  setTimeout(function () { if (!playerOpen()) checkUpdate(false); }, 8000);
  try { localStorage.removeItem('elhana.otaTry'); } catch (e) {}
  window.EH_OK = true;
  if (store(K.terms)) bootAccountFlow();
})();
