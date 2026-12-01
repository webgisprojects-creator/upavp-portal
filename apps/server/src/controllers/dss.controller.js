import * as dssRepository from '../repositories/dss.repository.js'
import { createDssService } from '../services/dss.service.js'

const dssService = createDssService(dssRepository)

export function analyses(_req, res) {
  res.json(dssService.getAnalyses())
}

export async function filterOptions(req, res) {
  res.json({ filterOptions: await dssService.getFilterOptions(req.body) })
}

export async function exportRecords(req, res) {
  res.json(await dssService.exportRecords(req.body))
}

export async function query(req, res) {
  res.json(await dssService.query(req.body))
}

export async function mapFeatures(req, res) {
  res.json(await dssService.getMapFeatures(req.body))
}

export async function featureDetails(req, res) {
  res.json(await dssService.getFeatureDetails(req.body))
}
