"use client";

import { newPerson, type PersonForm } from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { AddButton, Card, moved, replaced } from "../blog/formParts";
import { Chip } from "../Chip";
import { Field, type Problems } from "./editorParts";
import { OnePicture } from "./uploads";

// The people met at an event (design.md §14.31). Nobody is on the site until the owner
// says they agreed; the server holds to that too (content-schema.md §5a).

const MAX = COMMUNITY_LIMITS.people;

export function PeopleField({
  people,
  onPeople,
  errors,
}: {
  people: PersonForm[];
  onPeople: (change: (people: PersonForm[]) => PersonForm[]) => void;
  errors: Problems;
}) {
  return (
    <div className="grid gap-4">
      <ul className="grid gap-4">
        {people.map((person, index) => {
          const at = (field: string) => `people.${index}.${field}`;
          // By its key, not its place: an upload ends after the list has changed.
          const change = (next: Partial<PersonForm>) =>
            onPeople((list) => {
              const i = list.findIndex((p) => p.key === person.key);
              return i < 0 ? list : replaced(list, i, { ...list[i], ...next });
            });
          return (
            <Card
              key={person.key}
              label={person.name.trim() || `Person ${index + 1}`}
              index={index}
              total={people.length}
              onMove={(to) => onPeople((list) => moved(list, index, to))}
              onRemove={() =>
                onPeople((list) => list.filter((p) => p.key !== person.key))
              }
            >
              {!person.agreed && (
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <Chip tone="off">Draft</Chip>
                  Hidden until they say yes
                </p>
              )}
              <Field
                type="text"
                name={at("name")}
                label="Name"
                max={80}
                value={person.name}
                errors={errors}
                onChange={(name: string) => change({ name })}
              />
              <Field
                type="text"
                name={at("who")}
                label="Who they are to you"
                max={80}
                optional
                placeholder="A friend from the volunteers"
                value={person.who}
                errors={errors}
                onChange={(who: string) => change({ who })}
              />
              <Field
                type="long"
                name={at("how")}
                label="How you met"
                max={600}
                optional
                value={person.how}
                errors={errors}
                onChange={(how: string) => change({ how })}
              />
              <div className="grid gap-4">
                <p className="-mb-2 text-sm font-medium text-foreground">
                  Picture{" "}
                  <span className="font-normal text-muted">(optional)</span>
                </p>
                <OnePicture
                  picture={person.photo}
                  onPicture={(photo) => change({ photo })}
                  label={`picture of ${person.name.trim() || `person ${index + 1}`}`}
                />
                {person.photo && (
                  <Field
                    type="text"
                    name={at("photo.alt")}
                    label="Picture description"
                    max={200}
                    helper="What it shows, for people who can't see it. Needed to publish."
                    value={person.photoAlt}
                    errors={errors}
                    onChange={(photoAlt: string) => change({ photoAlt })}
                  />
                )}
              </div>
              <Field
                type="url"
                name={at("link")}
                label="Link"
                optional
                helper="Their site or profile."
                value={person.link}
                errors={errors}
                onChange={(link: string) => change({ link })}
              />
              <Field
                type="switch"
                name={at("agreed")}
                label="They said yes to being shown"
                helper="Only you can turn this on. Until then only you see them."
                value={person.agreed}
                errors={errors}
                onChange={(agreed: boolean) => change({ agreed })}
              />
            </Card>
          );
        })}
      </ul>
      {people.length < MAX ? (
        <AddButton onClick={() => onPeople((list) => [...list, newPerson()])}>
          Add a person
        </AddButton>
      ) : (
        <p className="text-sm text-muted">That is the most ({MAX}).</p>
      )}
    </div>
  );
}
