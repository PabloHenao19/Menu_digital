import { db } from "@/lib/db";
import fs from "fs";
import path from "path";

// Función helper para generar slug
function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remover acentos
    .replace(/[^a-z0-9]+/g, '-') // Reemplazar espacios y caracteres especiales con -
    .replace(/^-+|-+$/g, ''); // Remover - al inicio y final
}

async function main() {
  const dataPath = path.join(process.cwd(), "data", "menu.json");
  const file = fs.readFileSync(dataPath, "utf-8");
  const data = JSON.parse(file);

  let totalCategorias = 0;
  let totalPlatos = 0;
  let totalImagenes = 0;
  let createdPlatosCount = 0;
  let skippedPlatosCount = 0;

  for (const categoria of data) {
    totalCategorias++;

    // Generar slug para la categoría
    const categoriaSlug = generateSlug(categoria.nombre);

    const categoriaDB = await db.categoria.upsert({
      where: { slug: categoriaSlug }, // Cambiado: usar slug en lugar de nombre
      update: {},
      create: { 
        nombre: categoria.nombre,
        slug: categoriaSlug,
        descripcion: categoria.descripcion || `Categoría de ${categoria.nombre}`,
      },
    });

    for (const plato of categoria.platos) {
      totalPlatos++;

      // Generar slug para el plato
      const platoSlug = generateSlug(plato.nombre);

      const existingPlato = await db.plato.findFirst({
        where: { slug: platoSlug }, // Cambiado: buscar por slug
      });

      if (existingPlato) {
        skippedPlatosCount++;
        continue;
      }

      await db.plato.create({
        data: {
          nombre: plato.nombre,
          slug: platoSlug, // Agregado: slug obligatorio
          descripcion: plato.descripcion || `Delicioso ${plato.nombre}`, // Agregado: descripción obligatoria
          descripcionCorta: plato.descripcionCorta || null,
          precio: plato.precio,
          precioAnterior: plato.precioAnterior || null,
          disponible: plato.disponible ?? true,
          destacado: plato.destacado ?? false,
          etiquetas: plato.etiquetas || [],
          categoriaId: categoriaDB.id,
        },
      });

      createdPlatosCount++;

      if (plato.imagen) {
        totalImagenes++;
      }
    }
  }

  console.log(`\n📊 Estadísticas:`);
  console.log(`   Categorías: ${totalCategorias}`);
  console.log(
    `   Platos: ${totalPlatos} (${createdPlatosCount} creados, ${skippedPlatosCount} omitidos)`
  );
  console.log(`   Imágenes: ${totalImagenes}`);
}

main()
  .then(async () => {
    await db.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });