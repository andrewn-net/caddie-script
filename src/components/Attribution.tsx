interface AttributionProps {
  weatherActive?: boolean;
}

export function Attribution({ weatherActive = false }: AttributionProps) {
  return (
    <footer className="mt-8 border-t border-[#d7d0bf] pt-4 text-sm leading-6 text-[#4b5a50]">
      <p>
        Map data ©{" "}
        <a
          className="underline"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>{" "}
        contributors, available under the{" "}
        <a
          className="underline"
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          target="_blank"
          rel="noreferrer"
        >
          Open Database License (ODbL)
        </a>
        .
      </p>
      <p>
        {weatherActive ? "Weather from " : "Weather, when added, from "}
        <a
          className="underline"
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
        >
          Open-Meteo
        </a>{" "}
        under{" "}
        <a
          className="underline"
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        .
      </p>
    </footer>
  );
}
