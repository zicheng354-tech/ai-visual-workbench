import type { PromptTaskDto } from "@/api/types";
import type { PromptTask } from "@/types/workbench";

export function taskToDto(task: PromptTask): PromptTaskDto {
  return {
    id: task.id,
    kind: task.kind,
    label: task.label,
    prompt: task.prompt,
    negativePrompt: task.negativePrompt,
    status: task.status,
    fileName: task.fileName,
    dimensions: task.dimensions,
    usage: task.usage,
    imageUrl: task.imageUrl,
    error: task.error,
  };
}

export function taskFromDto(dto: PromptTaskDto): PromptTask {
  return {
    id: dto.id,
    kind: dto.kind,
    label: dto.label,
    prompt: dto.prompt,
    negativePrompt: dto.negativePrompt,
    status: dto.status,
    fileName: dto.fileName,
    dimensions: dto.dimensions,
    usage: dto.usage,
    imageUrl: dto.imageUrl,
    error: dto.error,
  };
}
