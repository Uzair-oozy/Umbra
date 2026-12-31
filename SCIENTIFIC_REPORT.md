# Umbra Scientific Report

## Meridian result

The replayed campaign is sealed at version 9. Gul revision 2 (`-1325` to `1175` local milliseconds) is effective; Gul revision 1 is retained in the journal but excluded from reconstruction.

The leading candidate is H4: centre 0 km, radius 10 km, posterior 0.9976025325. H5 follows at 0.0015256560. The final distribution sums to 1 within floating-point tolerance.

The verdict is supported under the simulation rule because H4 has probability at least 0.80 and at least two distinct stations supplied clear readings. This is a supported conclusion about the supplied disk family, not a direct physical measurement of asteroid radius.

## Weather evaluation

The operational logistic model is version `logit-1`. Development/final measurements recorded 360 final records:

- Constant forecast Brier: 0.2525831619
- Logistic forecast Brier: 0.1712651399

The logistic model has lower Brier error and is used by the optimiser. The constant model remains available as a repeatable baseline.

## Assumptions and limits

- A usable archive label means the archive night permits a reliable optical reading.
- Cloud, humidity and wind are transformed to percentage/20 scale before logistic inference.
- Unknown station data are rejected; absent or invalid values must not silently become clear weather.
- The archive is synthetic and population-specific; it does not justify use for real observatories or real asteroid campaigns.
- Planning uses a common uniform visibility threshold per weather zone; this is a simulation assumption, not direct evidence of real correlated weather.
