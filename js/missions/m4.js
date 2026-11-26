// Misión 4 — Hablar con el usuario (equivale a la Sección 6 del curso de referencia):
// input(), conversión con int(), float() y str(), f-strings, expresiones y formato decimal (:.1f / :.2f).
// Niveles 1 a 5 = ruta principal. Niveles 6 a 8 = extra opcional.
import { NOMBRES, CIUDADES, COMIDAS, JUEGOS } from "./data.js";

// Nombres y palabras sin tildes para códigos y recortes limpios.
const NOMBRES_A = ["Sofia", "Mateo", "Valentina", "Samuel", "Isabella", "Tomas", "Mariana", "Emilio", "Luciana", "Martin", "Salome", "Simon"];
const PRODUCTOS = ["empanada", "arepa", "pandebono", "jugo", "galleta", "sandwich", "brownie"];

const dossier = [
  {
    title: "⌨️ input(): preguntarle al usuario",
    body: `<p>Hasta ahora los datos estaban fijos dentro del código. Con <code>input()</code> tu programa puede <b>pedirle datos a quien lo usa</b> y guardar la respuesta en una variable.</p>
<p>En este sitio, cuando un programa usa <code>input()</code>, lee las respuestas de la cajita de <b>datos de prueba</b>, una por línea. ¡Prueba cambiar el nombre aquí abajo!</p>`,
    example: `nombre = input()\nprint("Hola,", nombre)`,
    exampleStdin: ["Sofía"],
    after: `<p>En el <b>Laboratorio libre</b> también puedes escribir una pregunta adentro, como <code>input("¿Cómo te llamas? ")</code>. En los ejercicios automáticos de esta misión usaremos <code>input()</code> <b>vacío por dentro</b> para que la salida coincida exacto.</p>`,
  },
  {
    title: "⚠️ ¡Ojo! input() siempre devuelve texto (str)",
    body: `<p>Esta es la trampa número 1 de Python: <b>todo lo que llega por <code>input()</code> es texto (<code>str</code>)</b>, aunque el usuario escriba un número.</p>
<p>Mira qué pasa si sumas dos resultados de <code>input()</code> sin convertirlos:</p>`,
    example: `a = input()\nb = input()\nprint(a + b)\nprint(type(a))`,
    exampleStdin: ["14", "2"],
    after: `<p>Como <code>"14"</code> y <code>"2"</code> son texto, el <code>+</code> los <b>pega</b> y sale <code>142</code> en vez de <code>16</code>.</p>`,
  },
  {
    title: "🔄 Convertir datos: int(), float() y str()",
    body: `<p>Para hacer cuentas con lo que escribió el usuario, primero hay que <b>convertirlo a número</b>:</p>
<table class="mini-table">
<tr><th>Función</th><th>Convierte a…</th><th>Ejemplo</th></tr>
<tr><td><code>int()</code></td><td>número entero (sin decimales)</td><td><code>int("14")</code> → <code>14</code></td></tr>
<tr><td><code>float()</code></td><td>número con decimales (con punto)</td><td><code>float("4.5")</code> → <code>4.5</code></td></tr>
<tr><td><code>str()</code></td><td>texto</td><td><code>str(14)</code> → <code>"14"</code></td></tr>
</table>
<p>Puedes convertir en dos líneas o directo en una sola: <code>int(input())</code>.</p>`,
    example: `a = int(input())\nb = int(input())\nprint(a + b)`,
    exampleStdin: ["14", "2"],
    after: `<p>Si el usuario puede escribir <b>decimales</b> (como una nota <code>4.5</code> o un precio <code>2.5</code>), usa <code>float(input())</code>:</p>`,
    example2: `nota1 = float(input())\nnota2 = float(input())\nprint((nota1 + nota2) / 2)`,
    example2Stdin: ["4.5", "3.5"],
  },
  {
    title: "✨ f-strings: mezclar texto y variables sin enredos",
    body: `<p>Antes tocaba usar muchos <code>+</code> y <code>str()</code> para armar una frase. Con un <b>f-string</b> solo pones una <code>f</code> <b>antes de las comillas</b> y escribes tus variables entre llaves <code>{ }</code>:</p>`,
    example: `nombre = input()\nedad = int(input())\nprint(f"Hola, soy {nombre} y tengo {edad} años")`,
    exampleStdin: ["Mateo", "14"],
    after: `<p>¡También puedes hacer <b>cuentas dentro de las llaves</b> sin crear otra variable!</p>`,
    example2: `precio = int(input())\ncantidad = int(input())\nprint(f"Pagas {precio * cantidad} pesos")`,
    example2Stdin: ["1500", "3"],
  },
  {
    title: "🎯 Decimales ordenados en un f-string",
    body: `<p>Cuando trabajas con promedios o precios, a veces salen demasiados decimales (o solo uno cuando quieres dos). Dentro de las llaves puedes elegir cuántos decimales mostrar:</p>
<ul>
<li><code>{valor:.1f}</code> → muestra <b>1 decimal</b> (ej. <code>4.3</code>).</li>
<li><code>{valor:.2f}</code> → muestra <b>2 decimales</b> (ej. <code>12.50</code>).</li>
</ul>`,
    example: `promedio = (4.5 + 3.8 + 4.2) / 3\ntotal = 12.5\nprint(f"Promedio: {promedio:.1f}")\nprint(f"Total: \${total:.2f}")`,
  },
  {
    title: "🧹 Combinando M3 + M4: limpiar lo que escribe el usuario",
    body: `<p>En la vida real, la gente a veces escribe espacios de más o todo en minúsculas. Puedes combinar <code>input()</code> con los métodos de la Misión 3 (<code>.strip()</code>, <code>.title()</code>, <code>.upper()</code>):</p>`,
    example: `nombre = input().strip().title()\nprint(f"¡Bienvenido, {nombre}!")`,
    exampleStdin: ["  sofia  "],
  },
  {
    title: "⚠️ Errores típicos (¡los vas a cazar!)",
    body: `<ul>
<li><b>Olvidar <code>int()</code>:</b> <code>a = input()</code> y luego <code>a + b</code> pega los textos (<code>"5" + "3"</code> da <code>"53"</code>).</li>
<li><b>Olvidar la <code>f</code>:</b> <code>print("Hola {nombre}")</code> imprime literal <code>Hola {nombre}</code>. Falta la <code>f</code> antes de las comillas.</li>
<li><b>Usar <code>int()</code> con un decimal:</b> <code>int("3.5")</code> da <i>ValueError</i>. Usa <code>float()</code>.</li>
<li><b>Olvidar los paréntesis:</b> escribir <code>nombre = input</code> sin <code>()</code> no pide nada al usuario.</li>
<li><b>Olvidar las llaves:</b> <code>f"Hola nombre"</code> imprime la palabra <code>nombre</code>, no el valor de la variable.</li>
</ul>`,
  },
];

// ---------------- Nivel 1: Predice la salida ----------------
const predict = [
  {
    id: "m4-p1", title: "Saludo interactivo",
    gen: (r) => {
      const n = r.pick(NOMBRES);
      const s = r.pick(["Hola", "Buenas", "Bienvenido"]);
      return {
        code: `nombre = input()\nprint(f"${s}, {nombre}!")`,
        stdin: [n],
      };
    },
    hint: "Mira el cuadro 'Lo que escribe el usuario': ese texto se guarda en nombre y entra dentro de {nombre}.",
  },
  {
    id: "m4-p2", title: "La trampa del texto",
    gen: (r) => {
      const a = r.int(2, 9), b = r.int(2, 9);
      return {
        code: `a = input()\nb = input()\nprint(a + b)\nprint(int(a) + int(b))`,
        stdin: [String(a), String(b)],
      };
    },
    hint: "En la primera suma a y b son texto (se pegan). En la segunda se convierten con int() y sí se suman como números.",
  },
  {
    id: "m4-p3", title: "Edad en unos años",
    gen: (r) => {
      const e = r.int(13, 16), k = r.int(2, 8);
      return {
        code: `edad = int(input())\nprint(f"En ${k} años tendrás {edad + ${k}}")`,
        stdin: [String(e)],
      };
    },
    hint: "edad se convierte a entero con int(input()). Dentro de las llaves se hace la suma antes de imprimir.",
  },
  {
    id: "m4-p4", title: "Precio con decimales",
    gen: (r) => {
      const p = r.pick(["1.5", "2.5", "3.5", "4.5"]);
      const q = r.int(2, 5);
      return {
        code: `precio = float(input())\ncantidad = int(input())\nprint(f"Total: {precio * cantidad:.1f}")`,
        stdin: [p, String(q)],
      };
    },
    hint: "Multiplica precio por cantidad y deja exactamente 1 decimal (:.1f), incluso si termina en .0.",
  },
  {
    id: "m4-p5", title: "Cuentas en el f-string",
    gen: (r) => {
      const prod = r.pick(PRODUCTOS);
      const p = r.int(2, 6) * 500;
      const q = r.int(2, 5);
      return {
        code: `producto = input()\nprecio = int(input())\ncantidad = int(input())\nprint(f"{cantidad} x {producto} = {precio * cantidad}")`,
        stdin: [prod, String(p), String(q)],
      };
    },
    hint: "Cada input() toma una línea en orden: primero producto, luego precio, luego cantidad.",
  },
  {
    id: "m4-p6", title: "Limpiar y saludar",
    gen: (r) => {
      const n = r.pick(NOMBRES_A).toLowerCase();
      const c = r.pick(["cali", "medellin", "bogota", "pereira", "armenia"]);
      return {
        code: `nombre = input().strip().title()\nciudad = input().strip().upper()\nprint(f"{nombre} ({ciudad})")`,
        stdin: [`  ${n}  `, ` ${c} `],
      };
    },
    hint: ".strip() quita espacios de los bordes, .title() pone mayúscula inicial y .upper() todo en MAYÚSCULAS.",
  },
];

// ---------------- Nivel 2: Completa el hueco ----------------
const fill = [
  {
    id: "m4-f1", title: "Pedir un dato",
    gen: (r) => ({
      code: `nombre = ___()\nprint(f"Hola, {nombre}")`,
      answer: "input",
      stdin: [r.pick(NOMBRES)],
    }),
    hint: "¿Qué función le pide un dato al usuario en Python?",
  },
  {
    id: "m4-f2", title: "Convertir a entero",
    gen: (r) => {
      const a = r.int(10, 30), b = r.int(5, 20);
      return {
        code: `a = ___(input())\nb = int(input())\nprint(a + b)`,
        answer: "int",
        stdin: [String(a), String(b)],
      };
    },
    hint: "La salida es la suma numérica, no los dos textos pegados. ¿Qué función convierte texto a entero?",
  },
  {
    id: "m4-f3", title: "Convertir a decimal",
    gen: (r) => {
      const pairs = [["4.5", "3.5"], ["4.0", "5.0"], ["3.5", "4.5"], ["2.5", "3.5"], ["4.5", "4.5"]];
      const [a, b] = r.pick(pairs);
      return {
        code: `n1 = ___(input())\nn2 = float(input())\nprint((n1 + n2) / 2)`,
        answer: "float",
        stdin: [a, b],
      };
    },
    hint: "La primera nota tiene punto decimal. ¿Qué función convierte texto a número decimal?",
  },
  {
    id: "m4-f4", title: "La letra mágica",
    gen: (r) => ({
      code: `nombre = input()\nedad = int(input())\nprint(___"Soy {nombre} y tengo {edad} años")`,
      answer: "f",
      stdin: [r.pick(NOMBRES), String(r.int(13, 16))],
    }),
    hint: "Para que Python reemplace {nombre} y {edad} por sus valores, falta una sola letra antes de las comillas.",
  },
  {
    id: "m4-f5", title: "Dentro de las llaves",
    gen: (r) => ({
      code: `comida = input()\nprecio = int(input())\nprint(f"Una {comida} cuesta {___}")`,
      answer: "precio",
      stdin: [r.pick(COMIDAS), String(r.int(3, 9) * 500)],
    }),
    hint: "Mira la salida esperada: ¿qué variable guarda el valor que aparece al final?",
  },
  {
    id: "m4-f6", title: "Dos decimales",
    gen: (r) => ({
      code: `total = float(input())\nprint(f"Pagas: {total:.___f}")`,
      answer: "2",
      stdin: [r.pick(["12.5", "8.4", "15.2", "9.6", "20.5"])],
    }),
    hint: "Cuenta cuántos números hay después del punto en la salida esperada.",
  },
];

// ---------------- Nivel 3: Ordena las líneas ----------------
const parsons = [
  {
    id: "m4-o1", title: "Saludo completo",
    gen: (r) => ({
      lines: [
        `nombre = input()`,
        `ciudad = input()`,
        `print(f"Hola, soy {nombre} de {ciudad}")`,
      ],
      stdin: [r.pick(NOMBRES), r.pick(CIUDADES)],
    }),
    hint: "Mira los datos de entrada: primero entra el nombre, luego la ciudad, y al final se imprime el saludo.",
  },
  {
    id: "m4-o2", title: "El doble del número",
    gen: (r) => ({
      lines: [
        `texto = input()`,
        `numero = int(texto)`,
        `doble = numero * 2`,
        `print(f"El doble es {doble}")`,
      ],
      stdin: [String(r.int(4, 25))],
    }),
    hint: "Primero pides el texto, luego lo conviertes a número, luego lo multiplicas y al final imprimes.",
  },
  {
    id: "m4-o3", title: "Cuenta de la tienda",
    gen: (r) => ({
      lines: [
        `precio = int(input())`,
        `cantidad = int(input())`,
        `total = precio * cantidad`,
        `print(f"Total a pagar: {total}")`,
      ],
      stdin: [String(r.int(2, 8) * 500), String(r.int(2, 6))],
    }),
    hint: "Primero lees los dos datos, luego calculas el total y por último lo muestras.",
  },
  {
    id: "m4-o4", title: "Nombre bien escrito",
    gen: (r) => ({
      lines: [
        `crudo = input()`,
        `nombre = crudo.strip().title()`,
        `print(f"Bienvenido, {nombre}")`,
      ],
      stdin: [`  ${r.pick(NOMBRES_A).toLowerCase()}  `],
    }),
    hint: "Primero recibes el dato crudo, luego lo limpias y al final lo imprimes.",
  },
];

// ---------------- Nivel 4: Caza el bug ----------------
const bug = [
  {
    id: "m4-b1", title: "Suma que pega textos",
    gen: (r) => {
      const a = r.int(5, 30), b = r.int(5, 30);
      return {
        code: `a = input()\nb = input()\nprint(f"Suma: {a + b}")`,
        fixed: `a = int(input())\nb = int(input())\nprint(f"Suma: {a + b}")`,
        stdin: [String(a), String(b)],
        requires: [{ re: /int\(/, msg: "convierte los datos con int()." }],
      };
    },
    hint: "input() entrega texto, por eso a + b pega los números en vez de sumarlos. Convierte ambos con int().",
  },
  {
    id: "m4-b2", title: "El f-string sin f",
    gen: (r) => ({
      code: `nombre = input()\njuego = input()\nprint("A {nombre} le gusta {juego}")`,
      fixed: `nombre = input()\njuego = input()\nprint(f"A {nombre} le gusta {juego}")`,
      stdin: [r.pick(NOMBRES), r.pick(JUEGOS)],
      requires: [{ re: /f["']/, msg: "usa un f-string (con la letra f antes de las comillas)." }],
    }),
    hint: "Sin la letra f antes de las comillas, Python imprime {nombre} y {juego} como texto normal.",
  },
  {
    id: "m4-b3", title: "Decimal dentro de int()",
    gen: (r) => ({
      code: `precio = int(input())\ncantidad = int(input())\nprint(f"Total: {precio * cantidad:.1f}")`,
      fixed: `precio = float(input())\ncantidad = int(input())\nprint(f"Total: {precio * cantidad:.1f}")`,
      stdin: [r.pick(["1.5", "2.5", "3.5", "4.5"]), String(r.int(2, 5))],
      requires: [{ re: /float\(/, msg: "convierte el precio decimal con float()." }],
    }),
    hint: "El precio tiene punto decimal, así que int() da ValueError. Cambia int() por float() en precio.",
  },
  {
    id: "m4-b4", title: "input sin paréntesis",
    gen: (r) => ({
      code: `ciudad = input\nprint(f"Vivo en {ciudad}")`,
      fixed: `ciudad = input()\nprint(f"Vivo en {ciudad}")`,
      stdin: [r.pick(CIUDADES)],
      requires: [{ re: /input\(\s*\)/, msg: "llama a input() con paréntesis." }],
    }),
    hint: "Para ejecutar una función como input siempre hay que poner paréntesis: input().",
  },
];

// ---------------- Nivel 5: Compilador guiado ----------------
const code = [
  {
    id: "m4-c1", title: "Preséntate",
    gen: (r) => {
      const t = () => ({ stdin: [r.pick(NOMBRES_A), r.pick(CIUDADES)] });
      return {
        prompt: `Pide el <code>nombre</code> y luego la <code>ciudad</code> usando <code>input()</code> (sin texto adentro). Imprime con un <b>f-string</b>:<pre class="console nosel">Me llamo Sofia y vivo en Cali</pre>(con los datos que entren en cada prueba).`,
        starter: "# Pide nombre y ciudad con input()\n",
        solution: `nombre = input()\nciudad = input()\nprint(f"Me llamo {nombre} y vivo en {ciudad}")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /input\(/, msg: "pide los datos con input()." },
          { re: /f["']/, msg: "usa un f-string para imprimir." },
        ],
      };
    },
    hint: 'nombre = input(), ciudad = input() y luego print(f"Me llamo {nombre} y vivo en {ciudad}").',
  },
  {
    id: "m4-c2", title: "Empanadas en la tienda",
    gen: (r) => {
      const t = () => ({ stdin: [String(r.int(2, 8) * 500), String(r.int(2, 6))] });
      return {
        prompt: `Pide dos números enteros con <code>int(input())</code>: primero el <code>precio</code> y luego la <code>cantidad</code>. Imprime con un <b>f-string</b>:<pre class="console nosel">Total: 6000</pre>`,
        starter: "# Convierte ambos input() con int()\n",
        solution: `precio = int(input())\ncantidad = int(input())\nprint(f"Total: {precio * cantidad}")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /int\(\s*input\(/, msg: "convierte la entrada con int(input())." },
          { re: /f["']/, msg: "usa un f-string para imprimir." },
        ],
      };
    },
    hint: 'precio = int(input()), cantidad = int(input()) y print(f"Total: {precio * cantidad}").',
  },
  {
    id: "m4-c3", title: "En 5 años",
    gen: (r) => {
      const t = () => ({ stdin: [r.pick(NOMBRES_A), String(r.int(13, 16))] });
      return {
        prompt: `Pide el <code>nombre</code> (texto) y luego la <code>edad</code> (entero). Imprime con un <b>f-string</b> cuántos años tendrá en 5 años, así:<pre class="console nosel">En 5 años, Mateo tendrá 19 años</pre>`,
        starter: "# Primero el nombre, luego la edad\n",
        solution: `nombre = input()\nedad = int(input())\nprint(f"En 5 años, {nombre} tendrá {edad + 5} años")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /int\(/, msg: "convierte la edad a entero con int()." },
          { re: /f["']/, msg: "usa un f-string." },
        ],
      };
    },
    hint: 'edad = int(input()) y dentro del f-string puedes escribir {edad + 5}.',
  },
  {
    id: "m4-c4", title: "Saludo bien escrito",
    gen: (r) => {
      const t = () => ({ stdin: [`  ${r.pick(NOMBRES_A).toLowerCase()}  `] });
      return {
        prompt: `Pide un <code>nombre</code> con <code>input()</code>. Viene en minúsculas y con espacios de más en los bordes. Límpialo con <code>.strip()</code> y ponle mayúscula inicial con <code>.title()</code>, luego imprime con un <b>f-string</b>:<pre class="console nosel">Hola, Sofia!</pre>`,
        starter: "# Limpia el texto que llega de input()\n",
        solution: `nombre = input().strip().title()\nprint(f"Hola, {nombre}!")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /\.strip\(\)/, msg: "quita los espacios con .strip()." },
          { re: /\.(title|capitalize)\(\)/, msg: "pon la primera letra en mayúscula." },
          { re: /f["']/, msg: "usa un f-string." },
        ],
      };
    },
    hint: 'nombre = input().strip().title() y luego print(f"Hola, {nombre}!").',
  },
];

// ---------------- Nivel 6 (extra): Bug difícil — DOS errores por programa ----------------
const bugHard = [
  {
    id: "m4-d1", title: "Doble despiste en la tienda",
    gen: (r) => ({
      code: `precio = input()\ncantidad = int(input())\nprint("Pagas {precio * cantidad}")`,
      fixed: `precio = int(input())\ncantidad = int(input())\nprint(f"Pagas {precio * cantidad}")`,
      stdin: [String(r.int(2, 8) * 500), String(r.int(2, 5))],
      requires: [
        { re: /precio\s*=\s*int\(/, msg: "convierte precio a entero con int()." },
        { re: /f["']/, msg: "agrega la f antes de las comillas del f-string." },
      ],
    }),
    hint: "Un error está en la línea 1 (precio quedó como texto) y otro en la línea 3 (falta la f del f-string).",
  },
  {
    id: "m4-d2", title: "Promedio con dos errores",
    gen: (r) => {
      const pairs = [["4.5", "3.5"], ["3.5", "4.5"], ["2.5", "4.5"], ["4.5", "2.5"]];
      const [a, b] = r.pick(pairs);
      return {
        code: `n1 = int(input())\nn2 = float(input())\nprom = n1 + n2 / 2\nprint(f"Promedio: {prom:.1f}")`,
        fixed: `n1 = float(input())\nn2 = float(input())\nprom = (n1 + n2) / 2\nprint(f"Promedio: {prom:.1f}")`,
        stdin: [a, b],
        requires: [
          { re: /n1\s*=\s*float\(/, msg: "convierte n1 con float()." },
          { re: /\(\s*n1\s*\+\s*n2\s*\)\s*\/\s*2/, msg: "pon paréntesis alrededor de n1 + n2 antes de dividir entre 2." },
        ],
      };
    },
    hint: "n1 llega con decimales (necesita float) y en el promedio faltan paréntesis para sumar primero.",
  },
  {
    id: "m4-d3", title: "Ficha incompleta",
    gen: (r) => ({
      code: `nombre = input\nedad = int(input())\nprint(f"Estudiante: nombre ({edad} años)")`,
      fixed: `nombre = input()\nedad = int(input())\nprint(f"Estudiante: {nombre} ({edad} años)")`,
      stdin: [r.pick(NOMBRES), String(r.int(13, 16))],
      requires: [
        { re: /input\(\s*\)/, msg: "pon paréntesis en input()." },
        { re: /\{nombre\}/, msg: "pon nombre entre llaves {nombre}." },
      ],
    }),
    hint: "A input le faltan paréntesis en la línea 1, y en la línea 3 falta encerrar nombre entre llaves.",
  },
];

// ---------------- Nivel 7 (extra): Reto con pruebas ocultas ----------------
const hidden = [
  {
    id: "m4-h1", title: "Promedio de tres notas",
    gen: (r) => {
      const triples = [
        ["4.5", "3.5", "4.0"],
        ["3.2", "4.4", "4.7"],
        ["5.0", "4.2", "3.8"],
        ["2.8", "3.6", "4.1"],
        ["4.1", "4.3", "3.9"],
      ];
      const chosen = r.sample(triples, 3);
      return {
        prompt: `Pide <b>tres notas decimales</b> con <code>float(input())</code>. Calcula su promedio e imprímelo con <b>1 decimal</b> usando un <b>f-string</b>:<pre class="console nosel">Promedio: 4.0</pre>`,
        starter: "# Lee 3 notas con float(input())\n",
        solution: `n1 = float(input())\nn2 = float(input())\nn3 = float(input())\nprom = (n1 + n2 + n3) / 3\nprint(f"Promedio: {prom:.1f}")`,
        tests: chosen.map((stdin) => ({ stdin })),
        usesInput: true,
        requires: [
          { re: /float\(/, msg: "convierte las notas con float()." },
          { re: /:\.1f\}/, msg: "formatea el promedio a 1 decimal con :.1f." },
        ],
      };
    },
    hint: 'prom = (n1 + n2 + n3) / 3 y luego print(f"Promedio: {prom:.1f}").',
  },
  {
    id: "m4-h2", title: "De minutos a horas",
    gen: (r) => {
      const t = () => ({ stdin: [String(r.int(1, 5) * 60 + r.int(5, 55))] });
      return {
        prompt: `Pide una cantidad entera de <code>minutos</code> con <code>int(input())</code>. Calcula cuántas <b>horas completas</b> son (<code>// 60</code>) y cuántos <b>minutos sobran</b> (<code>% 60</code>), e imprime con un <b>f-string</b>:<pre class="console nosel">2 horas y 15 minutos</pre>`,
        starter: "# Pide los minutos con int(input())\n",
        solution: `minutos = int(input())\nhoras = minutos // 60\nresto = minutos % 60\nprint(f"{horas} horas y {resto} minutos")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /int\(/, msg: "convierte los minutos con int()." },
          { re: /\/\//, msg: "usa // para las horas completas." },
          { re: /%/, msg: "usa % para los minutos sobrantes." },
          { re: /f["']/, msg: "usa un f-string." },
        ],
      };
    },
    hint: 'horas = minutos // 60, resto = minutos % 60 y print(f"{horas} horas y {resto} minutos").',
  },
  {
    id: "m4-h3", title: "Cuenta con dos decimales",
    gen: (r) => {
      const prices = ["2.5", "3.25", "4.5", "1.75", "6.2"];
      const t = () => ({ stdin: [r.pick(prices), String(r.int(2, 6))] });
      return {
        prompt: `Pide el <code>precio</code> (decimal con <code>float(input())</code>) y la <code>cantidad</code> (entero con <code>int(input())</code>). Imprime el total con signo <code>$</code> y <b>2 decimales</b>:<pre class="console nosel">Total: $7.50</pre>`,
        starter: "# precio es float, cantidad es int\n",
        solution: `precio = float(input())\ncantidad = int(input())\ntotal = precio * cantidad\nprint(f"Total: \${total:.2f}")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /float\(/, msg: "usa float() para el precio." },
          { re: /:\.2f\}/, msg: "muestra 2 decimales con :.2f." },
        ],
      };
    },
    hint: 'total = precio * cantidad y luego print(f"Total: ${total:.2f}").',
  },
];

// ---------------- Nivel 8 (extra): Jefe de misión ----------------
const boss = [
  {
    id: "m4-j1", title: "Recibo de la cafetería",
    gen: (r) => {
      const t = () => ({ stdin: [`  ${r.pick(PRODUCTOS)}  `, r.pick(["1500.5", "2200.0", "1850.5", "3100.0", "2750.5"]), String(r.int(2, 5))] });
      return {
        prompt: `Pide en orden: <code>producto</code> (texto, puede traer espacios), <code>precio</code> (decimal) y <code>cantidad</code> (entero). Imprime <b>exactamente</b> tres líneas con <b>f-strings</b>:<pre class="console nosel">Producto: EMPANADA\nCantidad: 3\nTotal: $4501.50</pre>El producto va limpio y en MAYÚSCULAS; el total con <code>$</code> y 2 decimales.`,
        starter: "# Pide producto, precio y cantidad\n",
        solution: `producto = input().strip().upper()\nprecio = float(input())\ncantidad = int(input())\ntotal = precio * cantidad\nprint(f"Producto: {producto}")\nprint(f"Cantidad: {cantidad}")\nprint(f"Total: \${total:.2f}")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /\.upper\(\)/, msg: "pon el producto en MAYÚSCULAS con .upper()." },
          { re: /float\(/, msg: "convierte el precio con float()." },
          { re: /:\.2f\}/, msg: "muestra el total con 2 decimales (:.2f)." },
        ],
      };
    },
    hint: 'producto = input().strip().upper(), precio = float(input()), cantidad = int(input()) y tres print con f-strings.',
  },
  {
    id: "m4-j2", title: "Carné del gamer",
    gen: (r) => {
      const t = () => ({ stdin: [`  ${r.pick(NOMBRES_A).toLowerCase()}  `, ` ${r.pick(JUEGOS)} `, String(r.int(5, 99))] });
      return {
        prompt: `Pide en orden: <code>nombre</code>, <code>juego</code> y <code>nivel</code> (entero). Limpia espacios en nombre y juego, pon el nombre con mayúscula inicial e imprime <b>exactamente</b> dos líneas:<pre class="console nosel">Jugador: Sofia (Minecraft)\nCodigo: SOF-12</pre>El código son las <b>3 primeras letras del nombre en MAYÚSCULAS</b>, un guion y el nivel.`,
        starter: "# Pide nombre, juego y nivel\n",
        solution: `nombre = input().strip().title()\njuego = input().strip()\nnivel = int(input())\ncodigo = f"{nombre[:3].upper()}-{nivel}"\nprint(f"Jugador: {nombre} ({juego})")\nprint(f"Codigo: {codigo}")`,
        tests: [t(), t(), t()],
        usesInput: true,
        requires: [
          { re: /int\(/, msg: "convierte el nivel con int()." },
          { re: /\[\s*0?\s*:\s*3\s*\]/, msg: "toma las 3 primeras letras del nombre con [:3]." },
          { re: /f["']/, msg: "usa f-strings." },
        ],
      };
    },
    hint: 'nombre = input().strip().title(), juego = input().strip(), nivel = int(input()). Para el código: nombre[:3].upper().',
  },
];

const withType = (type, list) => list.map((x) => ({ ...x, type }));

export default {
  id: 4,
  emoji: "⌨️",
  title: "Hablar con el usuario",
  subtitle: "input(), conversión y f-strings",
  dossier,
  levels: [
    { type: "predict", exercises: withType("predict", predict) },
    { type: "fill", exercises: withType("fill", fill) },
    { type: "parsons", exercises: withType("parsons", parsons) },
    { type: "bug", exercises: withType("bug", bug) },
    { type: "code", name: "Compilador guiado", exercises: withType("code", code) },
    { type: "bug", name: "Bug difícil", icon: "🕷️", extra: true, blurb: "Aquí cada programa tiene DOS errores.", exercises: withType("bug", bugHard) },
    { type: "code", name: "Reto con pruebas ocultas", icon: "🧪", extra: true, blurb: "Tu programa se prueba con valores distintos. ¡Que funcione para todos!", exercises: withType("code", hidden) },
    { type: "code", name: "Jefe de misión", icon: "👑", extra: true, blurb: "El reto final de la misión. ¡Tú puedes!", exercises: withType("code", boss) },
  ],
};
