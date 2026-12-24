import {calendarKey, dateInput} from '../calendar.mjs';
import {finishOccurrence} from '../schedules.mjs';

export function saveEquipment(data, asset, replacing = false) {
  if (!asset.name.trim() || !data.properties.some(p => p.id === asset.propertyId))
    throw Error('Choose a property and enter an equipment name.');
  if (asset.installed && asset.warranty && asset.warranty < asset.installed)
    throw Error('Warranty expiration must follow installation.');
  const assets = data.assets || [];
  if (replacing && !assets.some(a => a.id === asset.predecessor && a.propertyId === asset.propertyId))
    throw Error('Choose the original property for a replacement.');
  return {...data, assets:[...assets.filter(a => a.id !== asset.id).map(a =>
    replacing && a.id === asset.predecessor ? {...a, status:'Replaced'} : a), asset]};
}

export function recordService(data, service, complete, today = calendarKey()) {
  const asset = data.assets?.find(a => a.id === service.assetId && ['Active','Out of service'].includes(a.status));
  if (!asset) throw Error('Choose active equipment or equipment awaiting service.');
  if (!service.work.trim() || !service.date || dateInput(service.date) !== service.date || service.date > today)
    throw Error('Enter completed work and a valid date.');
  const related = row => row.propertyId === asset.propertyId && (!row.assetId || row.assetId === asset.id);
  if (service.documentId && !data.docs.some(d => d.id === service.documentId && d.propertyId === asset.propertyId))
    throw Error('Choose a document for this property.');
  if (service.repairId && !data.maintenance.some(r => r.id === service.repairId && related(r)))
    throw Error('Choose a repair for this equipment.');
  let tasks = data.tasks;
  const task = tasks.find(t => t.id === service.taskId && related(t) && t.status === 'pending');
  if ((service.taskId || complete) && !task) throw Error('Select a related open task.');
  if (complete) {
    tasks = task.repeat
      ? finishOccurrence(tasks,task.id,service.date,task.basis || 'completion',service.work,today)
      : tasks.map(t => t.id === task.id ? {...t,status:'done',completedOn:service.date,completionNote:service.work} : t);
  }
  return {...data,tasks,services:[...(data.services || []),service]};
}
